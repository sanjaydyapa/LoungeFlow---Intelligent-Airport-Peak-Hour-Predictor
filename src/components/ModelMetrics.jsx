import { useState, useEffect } from 'react';
import { Brain, Award } from 'lucide-react';
import { fetchMetadata } from '../services/api';

export default function ModelMetrics() {
  const [meta, setMeta] = useState(null);

  useEffect(() => {
    fetchMetadata().then(({ data, ok }) => {
      if (ok) setMeta(data);
    });
  }, []);

  if (!meta) return null;

  const { results, best_model, train_size, test_size } = meta;
  const modelNames = Object.keys(results);

  return (
    <div className="bg-white rounded-2xl border border-slate-200/60 p-6 card-hover">
      <div className="flex items-center gap-3 mb-5">
        <div className="w-9 h-9 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center">
          <Brain className="w-4 h-4 text-white" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-slate-900">Model Performance</h2>
          <p className="text-xs text-slate-500">
            Train: {train_size?.toLocaleString()} · Test: {test_size?.toLocaleString()} rows
          </p>
        </div>
      </div>

      <div className="space-y-3">
        {modelNames.map((name) => {
          const m = results[name];
          const isBest = name === best_model;
          return (
            <div
              key={name}
              className={`rounded-xl p-4 border transition-all ${
                isBest
                  ? 'bg-primary-50 border-primary-200 ring-1 ring-primary-300'
                  : 'bg-slate-50 border-slate-100'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className={`text-sm font-bold ${isBest ? 'text-primary-700' : 'text-slate-700'}`}>
                    {name}
                  </span>
                  {isBest && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold bg-primary-100 text-primary-700 px-2 py-0.5 rounded-full">
                      <Award className="w-3 h-3" /> Best
                    </span>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div>
                  <p className="text-xs text-slate-400">MAE</p>
                  <p className={`text-sm font-bold ${isBest ? 'text-primary-700' : 'text-slate-800'}`}>
                    {m.MAE}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">RMSE</p>
                  <p className={`text-sm font-bold ${isBest ? 'text-primary-700' : 'text-slate-800'}`}>
                    {m.RMSE}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">R²</p>
                  <p className={`text-sm font-bold ${isBest ? 'text-primary-700' : 'text-slate-800'}`}>
                    {m.R2}
                  </p>
                </div>
              </div>
              {isBest && (
                <div className="mt-2">
                  <div className="w-full h-1.5 bg-primary-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary-500 rounded-full"
                      style={{ width: `${Math.max(0, m.R2 * 100)}%` }}
                    />
                  </div>
                  <p className="text-xs text-primary-500 mt-1">R² = {(m.R2 * 100).toFixed(1)}% variance explained</p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
