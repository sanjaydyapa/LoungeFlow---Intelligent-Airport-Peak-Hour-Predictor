import { useState, useEffect, useRef } from 'react';
import { Play, RotateCcw, Activity, Target, TrendingUp, CheckCircle, Loader } from 'lucide-react';
import { startSimulation, fetchSimulationState, resetSimulation } from '../services/api';

export default function SimulationPanel() {
  const [state, setState] = useState(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(null);
  const pollRef = useRef(null);

  // Poll simulation state every 2 seconds while running
  useEffect(() => {
    if (!running) return;
    pollRef.current = setInterval(async () => {
      const { data, ok } = await fetchSimulationState();
      if (ok && data) {
        setState(data);
        if (data.complete) {
          setRunning(false);
          clearInterval(pollRef.current);
        }
      }
    }, 2000);
    return () => clearInterval(pollRef.current);
  }, [running]);

  async function handleStart() {
    setError(null);
    // Always reset first to clear any stale state
    await resetSimulation();
    setState(null);
    const { ok, error: err } = await startSimulation(undefined, 15);
    if (ok) {
      setRunning(true);
      // Immediately fetch initial state
      const { data } = await fetchSimulationState();
      if (data) setState(data);
    } else {
      setError(err || 'Failed to start simulation');
    }
  }

  async function handleReset() {
    clearInterval(pollRef.current);
    await resetSimulation();
    setState(null);
    setRunning(false);
    setError(null);
  }

  const progress = state?.progress || 0;
  const revealed = state?.revealed || [];
  const forecast = state?.forecast || [];
  const totalSteps = state?.totalSteps || 6;

  // Confidence indicator
  function getConfidence(accuracy) {
    if (accuracy >= 75) return { label: 'High Confidence', color: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-200' };
    if (accuracy >= 55) return { label: 'Moderate', color: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-200' };
    return { label: 'Low Confidence', color: 'text-red-600', bg: 'bg-red-50', border: 'border-red-200' };
  }

  const confidenceInfo = state ? getConfidence(state.rollingAccuracy) : null;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/60 p-6 card-hover">
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-xl flex items-center justify-center">
            <Activity className="w-4 h-4 text-white" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Real-Time Simulation</h2>
            <p className="text-xs text-slate-500">6-hour forecast · 15 sec/hour reveal</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {!running && !state?.complete && (
            <button
              onClick={handleStart}
              className="flex items-center gap-2 bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4" /> Start
            </button>
          )}
          {(state?.complete || error) && (
            <button
              onClick={handleReset}
              className="flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold px-4 py-2 rounded-xl transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> Reset
            </button>
          )}
          {running && (
            <span className="flex items-center gap-2 text-sm text-primary-600 font-medium">
              <Loader className="w-4 h-4 animate-spin" /> Running...
            </span>
          )}
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 mb-4 text-sm text-red-600">
          {error}
        </div>
      )}

      {!state && !running && (
        <div className="text-center py-12 text-slate-400">
          <Activity className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm">Click <strong>Start</strong> to begin the 6-hour simulation demo</p>
          <p className="text-xs mt-1">Actual values will be revealed every 15 seconds</p>
        </div>
      )}

      {state && (
        <>
          {/* Progress Bar */}
          <div className="mb-5">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
              <span>Progress</span>
              <span className="font-semibold text-slate-700">{Math.round(progress)}%</span>
            </div>
            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-primary-500 to-violet-500 rounded-full transition-all duration-1000 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {state.currentStep} of {totalSteps} hours revealed
            </p>
          </div>

          {/* Metrics Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
            {/* Peak Hour */}
            <div className="bg-slate-50 rounded-xl p-3 text-center">
              <Target className="w-4 h-4 text-red-500 mx-auto mb-1" />
              <p className="text-xs text-slate-500">Peak Hour</p>
              <p className="text-lg font-bold text-slate-900">{state.peakHour || '--'}</p>
              <p className="text-xs text-slate-400">{state.peakValue ? `${state.peakValue} people` : ''}</p>
            </div>
            {/* Cumulative MAE */}
            <div className="bg-slate-50 rounded-xl p-3 text-center">
              <TrendingUp className="w-4 h-4 text-primary-500 mx-auto mb-1" />
              <p className="text-xs text-slate-500">Cumulative MAE</p>
              <p className="text-lg font-bold text-slate-900">{state.cumulativeMAE}</p>
            </div>
            {/* Rolling Accuracy */}
            <div className="bg-slate-50 rounded-xl p-3 text-center">
              <CheckCircle className="w-4 h-4 text-emerald-500 mx-auto mb-1" />
              <p className="text-xs text-slate-500">Accuracy</p>
              <p className="text-lg font-bold text-slate-900">{state.rollingAccuracy}%</p>
            </div>
            {/* Confidence */}
            {confidenceInfo && (
              <div className={`${confidenceInfo.bg} border ${confidenceInfo.border} rounded-xl p-3 text-center`}>
                <Activity className={`w-4 h-4 ${confidenceInfo.color} mx-auto mb-1`} />
                <p className="text-xs text-slate-500">Confidence</p>
                <p className={`text-sm font-bold ${confidenceInfo.color}`}>{confidenceInfo.label}</p>
              </div>
            )}
          </div>

          {/* Revealed Hours Table */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 text-slate-500">
                  <th className="text-left px-4 py-2.5 font-medium">Hour</th>
                  <th className="text-right px-4 py-2.5 font-medium">Predicted</th>
                  <th className="text-right px-4 py-2.5 font-medium">Actual</th>
                  <th className="text-right px-4 py-2.5 font-medium">Error</th>
                </tr>
              </thead>
              <tbody>
                {forecast.map((f, i) => {
                  const rev = revealed.find((r) => r.step === i);
                  const isRevealed = !!rev;
                  return (
                    <tr
                      key={i}
                      className={`border-t border-slate-100 transition-colors ${
                        isRevealed ? 'bg-white' : 'bg-slate-50/50'
                      }`}
                    >
                      <td className="px-4 py-2.5 font-medium text-slate-700">{f.hour}</td>
                      <td className="px-4 py-2.5 text-right text-primary-600 font-semibold tabular-nums">
                        {f.predicted}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        {isRevealed ? (
                          <span className="text-emerald-600 font-semibold">{rev.actual}</span>
                        ) : (
                          <span className="text-slate-300">···</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        {isRevealed ? (
                          <span className={`font-semibold ${rev.error > 5 ? 'text-red-500' : 'text-slate-600'}`}>
                            ±{rev.error}
                          </span>
                        ) : (
                          <span className="text-slate-300">--</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {state.complete && (
            <div className="mt-4 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 text-sm text-emerald-700">
              ✓ Simulation complete — Final accuracy: <strong>{state.rollingAccuracy}%</strong>, MAE: <strong>{state.cumulativeMAE}</strong>
            </div>
          )}
        </>
      )}
    </div>
  );
}
