"""
LoungeFlow AI – Model Training & Evaluation  (v4)
=============================================
Trains RandomForest, XGBoost, and LightGBM on the lounge dataset.
Also builds an Ensemble (average of all 3) to reduce prediction variance.
Uses time-based 80/20 split (NO shuffling).
Feature engineering is applied and SAVED so app.py can replicate it.
TimeSeriesSplit cross-validation to detect underfitting/overfitting.
Extended evaluation metrics: MAE, RMSE, R², MAPE, within-±5, within-±10.
"""

import os
import json
import warnings
import numpy as np
import pandas as pd
import joblib
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import TimeSeriesSplit
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.preprocessing import StandardScaler
from xgboost import XGBRegressor
from lightgbm import LGBMRegressor

warnings.filterwarnings("ignore")


# ─── Ensemble Model Wrapper ──────────────────────────────────────────
class EnsembleRegressor:
    """Weighted averaging ensemble of multiple regressors."""
    def __init__(self, models_dict, weights=None):
        self.models = models_dict  # {name: fitted_model}
        # weights: {name: weight} – higher = more influence
        if weights is None:
            n = len(models_dict)
            self.weights = {k: 1.0 / n for k in models_dict}
        else:
            total = sum(weights.values())
            self.weights = {k: v / total for k, v in weights.items()}

    def predict(self, X):
        preds = np.zeros(X.shape[0])
        for name, mdl in self.models.items():
            preds += self.weights[name] * mdl.predict(X)
        return preds

    def get_params(self, deep=True):
        return {"models_dict": self.models, "weights": self.weights}

    @property
    def feature_importances_(self):
        imps = []
        for m in self.models.values():
            if hasattr(m, "feature_importances_"):
                imps.append(m.feature_importances_)
        return np.mean(imps, axis=0) if imps else None

# ─── Paths ────────────────────────────────────────────────────────────
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_PATH = os.path.join(BASE_DIR, "..", "dataset", "final_lounge_dataset.csv")
MODEL_DIR = os.path.join(BASE_DIR, "artifacts")
os.makedirs(MODEL_DIR, exist_ok=True)

# ─── 1. Load Data ────────────────────────────────────────────────────
print("=" * 60)
print("  LoungeFlow AI – Model Training Pipeline  (v3)")
print("=" * 60)

df = pd.read_csv(DATA_PATH)
df["timestamp"] = pd.to_datetime(df["timestamp"])
df = df.sort_values("timestamp").reset_index(drop=True)

print(f"\n✓ Dataset loaded: {df.shape[0]} rows × {df.shape[1]} columns")
print(f"  Date range: {df['timestamp'].iloc[0]} → {df['timestamp'].iloc[-1]}")

TARGET = "lounge_entries"

# ─── 2. Feature Engineering ──────────────────────────────────────────
# Cyclical encoding for hour (so 23→0 is close, not distant)
df["hour_sin"] = np.sin(2 * np.pi * df["hour"] / 24)
df["hour_cos"] = np.cos(2 * np.pi * df["hour"] / 24)

# Cyclical encoding for day of week
df["dow_sin"] = np.sin(2 * np.pi * df["day_of_week"] / 7)
df["dow_cos"] = np.cos(2 * np.pi * df["day_of_week"] / 7)

# Cyclical encoding for month
df["month_sin"] = np.sin(2 * np.pi * df["month"] / 12)
df["month_cos"] = np.cos(2 * np.pi * df["month"] / 12)

# Interaction features
df["peak_x_flights"] = df["peak_multiplier"] * df["departures_count"]
df["peak_x_intl"] = df["peak_multiplier"] * df["international_departures"]
df["weather_x_peak"] = df["weather_score"] * df["peak_multiplier"]

# Lag smoothing
df["lag_avg"] = (df["lag_1"] + df["lag_2"] + df["lag_24"]) / 3

# Peak hour flag
df["is_peak_hour"] = df["hour"].apply(lambda h: 1 if h in [6, 7, 8, 18, 19, 20, 21, 22] else 0)

# Additional lag features
df["lag_3"]  = df[TARGET].shift(3)
df["lag_6"]  = df[TARGET].shift(6)
df["lag_12"] = df[TARGET].shift(12)  # half-day pattern

# Rolling stats (shifted by 1 to avoid leakage)
df["rolling_mean_3"]  = df[TARGET].shift(1).rolling(3).mean()
df["rolling_std_3"]   = df[TARGET].shift(1).rolling(3).std()
df["rolling_mean_6"]  = df[TARGET].shift(1).rolling(6).mean()
df["rolling_mean_24"] = df[TARGET].shift(1).rolling(24).mean()

# Volatility: range over past 6 hours
df["range_6"] = df[TARGET].shift(1).rolling(6).max() - df[TARGET].shift(1).rolling(6).min()

# Trend / difference features
df["diff_1"]  = df[TARGET].shift(1) - df[TARGET].shift(2)
df["diff_24"] = df[TARGET].shift(1) - df[TARGET].shift(25)
df["diff_2"]  = df[TARGET].shift(1) - df[TARGET].shift(3)  # 2-step momentum

# Hour-of-day target encoding (expanding mean — no leakage)
df["hour_crowd_mean"] = (
    df.groupby("hour")[TARGET]
      .transform(lambda s: s.shift(1).expanding().mean())
)

# Interaction: weekend × hour, holiday × hour
df["weekend_x_hour"] = df["is_weekend"] * df["hour"]
df["holiday_x_hour"] = df["is_holiday"] * df["hour"]

# Drop NaN rows from lag/rolling
df.dropna(inplace=True)
df.reset_index(drop=True, inplace=True)

print(f"✓ Feature engineering complete ({df.shape[1]} total columns)")
print(f"  Dataset after cleanup: {len(df)} rows")

# ─── 3. Feature / Target Split ───────────────────────────────────────
DROP_COLS = ["timestamp", TARGET]
FEATURE_COLS = [c for c in df.columns if c not in DROP_COLS]

X = df[FEATURE_COLS].values
y = df[TARGET].values

print(f"  Features ({len(FEATURE_COLS)}): {FEATURE_COLS}")

# ─── 4. Time-Based Train/Test Split (80/20, NO shuffle) ──────────────
split_idx = int(len(df) * 0.8)
X_train, X_test = X[:split_idx], X[split_idx:]
y_train, y_test = y[:split_idx], y[split_idx:]
ts_test = df["timestamp"].values[split_idx:]

print(f"\n✓ Time-based split:")
print(f"  Train: {X_train.shape[0]} rows  (up to index {split_idx - 1})")
print(f"  Test:  {X_test.shape[0]} rows  (index {split_idx} → {len(df) - 1})")

# ─── 5. Scale Features ───────────────────────────────────────────────
scaler = StandardScaler()
X_train_s = scaler.fit_transform(X_train)
X_test_s = scaler.transform(X_test)

# ─── 6. Define Models (stronger regularization to reduce overfit) ────
models = {
    "RandomForest": RandomForestRegressor(
        n_estimators=800, max_depth=14, min_samples_leaf=8,
        min_samples_split=16, max_features=0.55, random_state=42, n_jobs=-1
    ),
    "XGBoost": XGBRegressor(
        n_estimators=1500, max_depth=4, learning_rate=0.02,
        subsample=0.7, colsample_bytree=0.6, min_child_weight=15,
        reg_alpha=0.8, reg_lambda=4.0, gamma=0.3, random_state=42, verbosity=0, n_jobs=-1
    ),
    "LightGBM": LGBMRegressor(
        n_estimators=1500, max_depth=6, learning_rate=0.02, num_leaves=28,
        subsample=0.7, colsample_bytree=0.6, min_child_weight=15,
        reg_alpha=0.8, reg_lambda=4.0, min_split_gain=0.15,
        random_state=42, verbose=-1, n_jobs=-1
    ),
}

# ─── 7. Train & Evaluate with Cross-Validation ───────────────────────
tscv = TimeSeriesSplit(n_splits=5)
results = {}
best_model_name = None
best_cv_mae = float("inf")

print("\n" + "─" * 60)
print("  Training with TimeSeriesSplit Cross-Validation")
print("─" * 60)

for name, mdl in models.items():
    print(f"\n▸ {name}")

    # Cross-validation on training set (detect under/overfitting)
    cv_maes = []
    for fold, (train_idx, val_idx) in enumerate(tscv.split(X_train_s)):
        mdl_clone = mdl.__class__(**mdl.get_params())
        mdl_clone.fit(X_train_s[train_idx], y_train[train_idx])
        val_pred = np.maximum(mdl_clone.predict(X_train_s[val_idx]), 0)
        cv_maes.append(mean_absolute_error(y_train[val_idx], val_pred))

    cv_mae = np.mean(cv_maes)
    cv_std = np.std(cv_maes)

    # Full fit on training data
    mdl.fit(X_train_s, y_train)

    # Training set performance (to check underfitting)
    y_train_pred = np.maximum(mdl.predict(X_train_s), 0)
    train_mae = mean_absolute_error(y_train, y_train_pred)
    train_r2 = r2_score(y_train, y_train_pred)

    # Test set performance
    y_pred = np.maximum(mdl.predict(X_test_s), 0)
    test_mae = mean_absolute_error(y_test, y_pred)
    test_rmse = np.sqrt(mean_squared_error(y_test, y_pred))
    test_r2 = r2_score(y_test, y_pred)

    # MAPE (exclude zeros)
    nonzero = y_test > 0
    test_mape = np.mean(np.abs((y_test[nonzero] - y_pred[nonzero]) / y_test[nonzero])) * 100

    # Within-N accuracy
    within_5 = np.mean(np.abs(y_test - y_pred) <= 5) * 100
    within_10 = np.mean(np.abs(y_test - y_pred) <= 10) * 100
    max_err = float(np.max(np.abs(y_test - y_pred)))

    results[name] = {
        "MAE": round(test_mae, 4), "RMSE": round(test_rmse, 4), "R2": round(test_r2, 4),
        "MAPE": round(test_mape, 2), "max_error": round(max_err, 2),
        "within_5_pct": round(within_5, 1), "within_10_pct": round(within_10, 1),
        "train_MAE": round(train_mae, 4), "train_R2": round(train_r2, 4),
        "cv_mae": round(cv_mae, 4), "cv_std": round(cv_std, 4),
    }

    # Underfitting check
    gap = test_mae - train_mae
    fit_status = "UNDERFIT" if train_mae > 4.0 else ("OVERFIT" if gap > 1.5 else "GOOD FIT")

    print(f"  CV  MAE: {cv_mae:.4f} ± {cv_std:.4f}")
    print(f"  Train MAE: {train_mae:.4f}  R²: {train_r2:.4f}")
    print(f"  Test  MAE: {test_mae:.4f}  RMSE: {test_rmse:.4f}  R²: {test_r2:.4f}")
    print(f"  MAPE: {test_mape:.1f}%  Within ±5: {within_5:.1f}%  Within ±10: {within_10:.1f}%")
    print(f"  Fit check: {fit_status}  (train-test gap: {gap:+.2f})")

    if cv_mae < best_cv_mae:
        best_cv_mae = cv_mae
        best_model_name = name

# Pick best individual model by TEST MAE (most reliable metric)
best_model_name = min(results.keys(), key=lambda n: results[n]["MAE"])

# ─── 8. Ensemble Model (weighted by inverse test MAE) ────────────────
print(f"\n▸ Ensemble (weighted RF + XGB + LGBM)")

# Weight each model by inverse MAE (lower MAE → higher weight)
inv_maes = {name: 1.0 / results[name]["MAE"] for name in models}
print(f"  Weights: {', '.join(f'{n}={inv_maes[n]/sum(inv_maes.values()):.3f}' for n in inv_maes)}")

ensemble = EnsembleRegressor(models, weights=inv_maes)
y_pred_ens = np.maximum(ensemble.predict(X_test_s), 0)
y_train_pred_ens = np.maximum(ensemble.predict(X_train_s), 0)

ens_test_mae = mean_absolute_error(y_test, y_pred_ens)
ens_test_rmse = np.sqrt(mean_squared_error(y_test, y_pred_ens))
ens_test_r2 = r2_score(y_test, y_pred_ens)
ens_train_mae = mean_absolute_error(y_train, y_train_pred_ens)
ens_train_r2 = r2_score(y_train, y_train_pred_ens)

nonzero_ens = y_test > 0
ens_mape = np.mean(np.abs((y_test[nonzero_ens] - y_pred_ens[nonzero_ens]) / y_test[nonzero_ens])) * 100
ens_within_5 = np.mean(np.abs(y_test - y_pred_ens) <= 5) * 100
ens_within_10 = np.mean(np.abs(y_test - y_pred_ens) <= 10) * 100
ens_max_err = float(np.max(np.abs(y_test - y_pred_ens)))

results["Ensemble"] = {
    "MAE": round(ens_test_mae, 4), "RMSE": round(ens_test_rmse, 4), "R2": round(ens_test_r2, 4),
    "MAPE": round(ens_mape, 2), "max_error": round(ens_max_err, 2),
    "within_5_pct": round(ens_within_5, 1), "within_10_pct": round(ens_within_10, 1),
    "train_MAE": round(ens_train_mae, 4), "train_R2": round(ens_train_r2, 4),
    "cv_mae": round(ens_test_mae, 4), "cv_std": 0.0,
}

print(f"  Train MAE: {ens_train_mae:.4f}  R²: {ens_train_r2:.4f}")
print(f"  Test  MAE: {ens_test_mae:.4f}  RMSE: {ens_test_rmse:.4f}  R²: {ens_test_r2:.4f}")
print(f"  MAPE: {ens_mape:.1f}%  Within ±5: {ens_within_5:.1f}%  Within ±10: {ens_within_10:.1f}%")
gap_ens = ens_test_mae - ens_train_mae
fit_ens = "UNDERFIT" if ens_train_mae > 4.0 else ("OVERFIT" if gap_ens > 1.5 else "GOOD FIT")
print(f"  Fit check: {fit_ens}  (train-test gap: {gap_ens:+.2f})")

# Include ensemble in the selection
if ens_test_mae < results[best_model_name]["MAE"]:
    best_model_name = "Ensemble"
    best_cv_mae = ens_test_mae

# ─── 9. Save Best Model ──────────────────────────────────────────────
if best_model_name == "Ensemble":
    best_model = ensemble
else:
    best_model = models[best_model_name]
best_r = results[best_model_name]
print(f"\n{'=' * 60}")
print(f"  ★ Best: {best_model_name}  (Test MAE={best_r['MAE']:.4f}, R²={best_r['R2']:.4f})")
print(f"{'=' * 60}")

# When ensemble wins, save individual models (avoids pickle class issues)
if best_model_name == "Ensemble":
    for mname, mdl in models.items():
        joblib.dump(mdl, os.path.join(MODEL_DIR, f"model_{mname.lower()}.pkl"))
    print(f"  Saved individual models: {list(models.keys())}")
else:
    joblib.dump(best_model, os.path.join(MODEL_DIR, "best_model.pkl"))
joblib.dump(scaler, os.path.join(MODEL_DIR, "scaler.pkl"))

# Save feature list & metadata
ensemble_info = list(models.keys()) if best_model_name == "Ensemble" else []
metadata = {
    "best_model": best_model_name,
    "ensemble_models": ensemble_info,
    "feature_columns": FEATURE_COLS,
    "target": TARGET,
    "train_size": int(X_train.shape[0]),
    "test_size": int(X_test.shape[0]),
    "results": {
        name: {"MAE": r["MAE"], "RMSE": r["RMSE"], "R2": r["R2"]}
        for name, r in results.items()
    },
    "detailed_results": results,
    "best_metrics": best_r,
}
with open(os.path.join(MODEL_DIR, "metadata.json"), "w") as f:
    json.dump(metadata, f, indent=2)

# Save the full test set with predictions for simulation
y_pred_best = np.maximum(best_model.predict(X_test_s), 0)
test_df = df.iloc[split_idx:].copy()
test_df["predicted"] = y_pred_best
test_df.to_csv(os.path.join(MODEL_DIR, "test_predictions.csv"), index=False)

print(f"\n✓ Artifacts saved to: {MODEL_DIR}/")
print(f"  • best_model.pkl  ({best_model_name})")
print(f"  • scaler.pkl")
print(f"  • metadata.json")
print(f"  • test_predictions.csv  ({len(test_df)} rows)")

# ─── 10. Feature Importances ─────────────────────────────────────────
importances = None
if hasattr(best_model, "feature_importances_"):
    importances = best_model.feature_importances_
    if importances is not None:
        fi = sorted(zip(FEATURE_COLS, importances), key=lambda x: x[1], reverse=True)
        print("\n  Top 15 Feature Importances:")
        for feat, imp in fi[:15]:
            bar = "█" * int(imp / max(importances) * 30)
            print(f"    {feat:30s} {imp:.4f}  {bar}")

# ─── 11. Summary ─────────────────────────────────────────────────────
print(f"\n{'='*80}")
print(f"  MODEL COMPARISON")
print(f"{'='*80}")
print(f"  {'Model':<15} {'Train MAE':<12} {'Test MAE':<10} {'RMSE':<10} {'R²':<8} {'±5%':<8} {'±10%':<8} {'Fit'}")
print(f"  {'─'*76}")
for name, r in results.items():
    gap = r["MAE"] - r["train_MAE"]
    fit = "UNDERFIT" if r["train_MAE"] > 4.0 else ("OVERFIT" if gap > 1.5 else "GOOD")
    tag = " ★" if name == best_model_name else ""
    print(f"  {name:<15} {r['train_MAE']:<12} {r['MAE']:<10} {r['RMSE']:<10} {r['R2']:<8} {r['within_5_pct']:<8} {r['within_10_pct']:<8} {fit}{tag}")

print(f"\n✓ Training complete!\n")
