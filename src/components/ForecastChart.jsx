import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  ResponsiveContainer,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ComposedChart,
} from 'recharts';
import { TrendingUp, Play, RotateCcw, Loader } from 'lucide-react';
import {
  startSimulation,
  fetchSimulationState,
  resetSimulation,
} from '../services/api';

/* ── Tooltip – shows predicted, actual, accuracy per hour ──────────── */
function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const entry = payload[0]?.payload;
  if (!entry || entry.predicted == null) return null;

  return (
    <div className="bg-white border border-slate-200 rounded-2xl px-5 py-4 shadow-2xl min-w-[220px]">
      <p className="text-base font-bold text-slate-800 mb-2.5">{entry.fullLabel || entry.hour}</p>
      <div className="flex items-center gap-2 mb-1.5">
        <span className="w-2.5 h-2.5 bg-violet-500 rounded-full inline-block" />
        <span className="text-sm text-violet-600 font-semibold">
          Predicted : {entry.predicted} people
        </span>
      </div>
      {entry.actual != null && (
        <>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full inline-block" />
            <span className="text-sm text-emerald-600 font-semibold">
              Actual : {entry.actual} people
            </span>
          </div>
          {entry.accuracy != null && (
            <div className="flex items-center gap-2 mt-2 pt-2 border-t border-slate-100">
              <span className={`text-sm font-bold ${entry.accuracy >= 75 ? 'text-emerald-600' : entry.accuracy >= 50 ? 'text-amber-600' : 'text-red-500'}`}>
                Accuracy : {entry.accuracy}%
              </span>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function CustomCursor({ points, height }) {
  if (!points?.length) return null;
  const { x } = points[0];
  return (
    <line x1={x} y1={0} x2={x} y2={height}
      stroke="#94a3b8" strokeWidth={1} strokeDasharray="4 4" />
  );
}

/* ── Main Component ─────────────────────────────────────────────────── */
export default function ForecastChart({ onSimUpdate }) {
  const [simRunning, setSimRunning] = useState(false);
  const [simComplete, setSimComplete] = useState(false);
  const [simState, setSimState] = useState(null);
  const [simError, setSimError] = useState(null);

  /* Animation state */
  const [animProgress, setAnimProgress] = useState(1);
  const pollRef = useRef(null);
  const animRef = useRef(null);
  const lastStepRef = useRef(0);
  const animStartRef = useRef(0);
  const ANIM_DURATION = 900; // ms per step

  /* ── Poll backend every 1.5s while running ── */
  useEffect(() => {
    if (!simRunning) return;
    pollRef.current = setInterval(async () => {
      const { data: s, ok } = await fetchSimulationState();
      if (ok && s) {
        setSimState(s);
        onSimUpdate?.(s);
        if (s.currentStep > lastStepRef.current) {
          lastStepRef.current = s.currentStep;
          setAnimProgress(0);
          animStartRef.current = performance.now();
        }
        if (s.complete) {
          setSimRunning(false);
          setSimComplete(true);
          clearInterval(pollRef.current);
        }
      }
    }, 1500);
    return () => clearInterval(pollRef.current);
  }, [simRunning]);

  /* ── requestAnimationFrame loop for smooth lerp ── */
  useEffect(() => {
    if (animProgress >= 1) return;
    const tick = (now) => {
      const t = Math.min((now - animStartRef.current) / ANIM_DURATION, 1);
      setAnimProgress(1 - Math.pow(1 - t, 3)); // ease-out cubic
      if (t < 1) animRef.current = requestAnimationFrame(tick);
    };
    animRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animRef.current);
  }, [animProgress]);

  /* ── Handlers ── */
  const handleStart = useCallback(async () => {
    setSimError(null);
    setSimComplete(false);
    setSimState(null);
    onSimUpdate?.(null);
    lastStepRef.current = 0;
    setAnimProgress(1);
    await resetSimulation();
    const { ok, error: err } = await startSimulation(undefined, 15);
    if (ok) setSimRunning(true);
    else setSimError(err || 'Failed to start');
  }, [onSimUpdate]);

  const handleReset = useCallback(async () => {
    clearInterval(pollRef.current);
    cancelAnimationFrame(animRef.current);
    await resetSimulation();
    setSimState(null);
    setSimRunning(false);
    setSimComplete(false);
    setSimError(null);
    lastStepRef.current = 0;
    setAnimProgress(1);
    onSimUpdate?.(null);
  }, [onSimUpdate]);

  /* ── Build chart data ── */
  const revealed = simState?.revealed || [];
  const forecast = simState?.forecast || [];
  const simActive = simRunning || simComplete;
  const hasData = simActive && forecast.length > 0;

  // Memoize chart data from revealed + forecast to avoid unnecessary recalculations
  const chartData = useMemo(() => {
    if (!hasData) return [];

    // Sort revealed by step to guarantee sequential order
    const sorted = [...revealed].sort((a, b) => a.step - b.step);

    const points = sorted.map((r, idx) => {
      const f = forecast[r.step] || {};
      return {
        idx,                              // sequential index for stable ordering
        step: r.step,
        hour: r.hour,                     // e.g. "11:00"
        fullLabel: f.fullLabel || r.hour,
        predicted: r.predicted,
        actual: r.actual,
        accuracy: r.accuracy,
        isPeak: f.isPeak || false,
      };
    });

    // Lerp animation for the newest point
    if (points.length > 0 && animProgress < 1) {
      const last = points[points.length - 1];
      const prevPred = points.length >= 2 ? points[points.length - 2].predicted : 0;
      const prevActual = points.length >= 2 ? points[points.length - 2].actual : 0;
      points[points.length - 1] = {
        ...last,
        predicted: Math.round(prevPred + (last.predicted - prevPred) * animProgress),
        actual: Math.round(prevActual + (last.actual - prevActual) * animProgress),
      };
    }

    return points;
  }, [revealed, forecast, hasData, animProgress]);

  // Chart Y domain
  const allVals = chartData.flatMap(d => [d.predicted, d.actual].filter(v => v != null));
  const yMax = allVals.length ? Math.ceil(Math.max(...allVals) * 1.15) : 60;

  const accuracy = simState?.rollingAccuracy;
  const mae = simState?.cumulativeMAE;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/60 p-6 card-hover relative overflow-hidden">
      <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-bl from-primary-50 to-transparent rounded-full -translate-y-32 translate-x-32 opacity-60" />

      <div className="relative">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-6 gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-gradient-to-br from-violet-500 to-purple-600 rounded-xl flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">6-Hour Crowd Forecast</h2>
              <p className="text-xs text-slate-500">
                {simActive
                  ? 'Simulating predicted vs actual from a random test window'
                  : 'Click Start to run a 6-hour prediction simulation (90 sec)'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {!simRunning && !simComplete && (
              <button
                onClick={handleStart}
                className="flex items-center gap-2 bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition-colors cursor-pointer shadow-sm"
              >
                <Play className="w-4 h-4" /> Start
              </button>
            )}
            {simRunning && (
              <span className="flex items-center gap-2 text-sm text-primary-600 font-medium bg-primary-50 px-4 py-2.5 rounded-xl">
                <Loader className="w-4 h-4 animate-spin" /> Simulating...
              </span>
            )}
            {simComplete && (
              <>
                <button
                  onClick={handleStart}
                  className="flex items-center gap-2 bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition-colors cursor-pointer shadow-sm"
                >
                  <Play className="w-4 h-4" /> Run Again
                </button>
                <button
                  onClick={handleReset}
                  className="flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" /> Reset
                </button>
              </>
            )}
          </div>
        </div>

        {simError && (
          <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 mb-4 text-sm text-red-600">
            {simError}
          </div>
        )}

        {/* Progress bar while running */}
        {simRunning && simState && (
          <div className="mb-4">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
              <span>{simState.currentStep} of {simState.totalSteps} hours revealed</span>
              <span className="font-semibold text-slate-700">{Math.round(simState.progress)}%</span>
            </div>
            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-400 to-emerald-600 rounded-full transition-all duration-1000 ease-out"
                style={{ width: `${simState.progress}%` }}
              />
            </div>
          </div>
        )}

        {/* Completion banner */}
        {simComplete && accuracy != null && (
          <div className="flex flex-wrap items-center gap-4 mb-4 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3">
            <span className="text-sm text-emerald-700">
              ✓ Simulation complete — Total Accuracy: <strong>{accuracy}%</strong> · MAE: <strong>{mae}</strong>
            </span>
            <div className="flex items-center gap-4 ml-auto text-xs">
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-violet-500 rounded inline-block" /> Predicted
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-emerald-500 rounded inline-block" /> Actual
              </span>
            </div>
          </div>
        )}

        {/* Legend during sim */}
        {simRunning && revealed.length > 0 && (
          <div className="flex items-center gap-4 mb-3 text-xs text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-violet-500 rounded inline-block" /> Predicted
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-emerald-500 rounded inline-block" /> Actual
            </span>
          </div>
        )}

        {/* Chart area */}
        <div className="h-[340px]">
          {!hasData ? (
            /* Empty state — before simulation starts */
            <div className="h-full flex flex-col items-center justify-center text-slate-400 border-2 border-dashed border-slate-200 rounded-xl">
              <TrendingUp className="w-12 h-12 mb-3 opacity-20" />
              <p className="text-sm font-medium">No data yet</p>
              <p className="text-xs mt-1">Click <strong>Start</strong> to begin the 6-hour forecast simulation</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 10, right: 20, left: -10, bottom: 5 }}>
                <defs>
                  <linearGradient id="predGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="actGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis
                  dataKey="hour"
                  type="category"
                  allowDuplicatedCategory={false}
                  interval={0}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#94a3b8', fontSize: 12, fontWeight: 500 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  width={40}
                  domain={[0, yMax]}
                />
                <Tooltip content={<CustomTooltip />} cursor={<CustomCursor />} />

                {/* Predicted (violet) */}
                <Area
                  type="monotone"
                  dataKey="predicted"
                  stroke="#8b5cf6"
                  strokeWidth={3}
                  fill="url(#predGrad)"
                  dot={(props) => {
                    const { cx, cy, value, index } = props;
                    if (value == null || isNaN(cx)) return null;
                    return (
                      <circle key={`pred-${index}`} cx={cx} cy={cy} r={4}
                        fill="#8b5cf6" stroke="#fff" strokeWidth={2} />
                    );
                  }}
                  activeDot={{ r: 6, fill: '#8b5cf6', stroke: '#fff', strokeWidth: 2 }}
                  isAnimationActive={false}
                />

                {/* Actual (green) — dots at each hour for hover */}
                <Area
                  type="monotone"
                  dataKey="actual"
                  stroke="#10b981"
                  strokeWidth={3}
                  fill="url(#actGrad)"
                  dot={(props) => {
                    const { cx, cy, value, index } = props;
                    if (value == null || isNaN(cx)) return null;
                    return (
                      <g key={`act-${index}`}>
                        <circle cx={cx} cy={cy} r={7} fill="#10b981" opacity={0.15} />
                        <circle cx={cx} cy={cy} r={5} fill="#10b981" stroke="#fff" strokeWidth={2} />
                      </g>
                    );
                  }}
                  activeDot={{ r: 7, fill: '#10b981', stroke: '#fff', strokeWidth: 2 }}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}
