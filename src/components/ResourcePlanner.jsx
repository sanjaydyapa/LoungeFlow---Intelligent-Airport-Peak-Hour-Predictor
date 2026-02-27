import { useState, useEffect, useCallback } from 'react';
import {
  Users,
  Shield,
  AlertTriangle,
  CheckCircle,
  Clock,
  ChevronLeft,
  ChevronRight,
  UtensilsCrossed,
  Coffee,
  Sandwich,
  Cookie,
  GlassWater,
  Salad,
  Cake,
  Loader,
  Activity,
} from 'lucide-react';
import { fetchHourlyResources } from '../services/api';

/* ── Icon + color map for menu items ──────────────────────────────── */
const menuIconMap = {
  Coffee:     { Icon: Coffee,     gradient: 'from-amber-400 to-amber-600' },
  Sandwiches: { Icon: Sandwich,   gradient: 'from-orange-400 to-orange-600' },
  Snacks:     { Icon: Cookie,     gradient: 'from-rose-400 to-rose-600' },
  Beverages:  { Icon: GlassWater, gradient: 'from-sky-400 to-sky-600' },
  Salads:     { Icon: Salad,      gradient: 'from-emerald-400 to-emerald-600' },
  Desserts:   { Icon: Cake,       gradient: 'from-pink-400 to-pink-600' },
};

/* ── Status config ───────────────────────────────────────────────── */
const statusConfig = {
  optimal:  { bg: 'bg-emerald-50', border: 'border-emerald-200', badge: 'bg-emerald-100 text-emerald-700', icon: CheckCircle },
  moderate: { bg: 'bg-blue-50',    border: 'border-blue-200',    badge: 'bg-blue-100 text-blue-700',       icon: Activity },
  high:     { bg: 'bg-amber-50',   border: 'border-amber-200',   badge: 'bg-amber-100 text-amber-700',     icon: AlertTriangle },
  critical: { bg: 'bg-red-50',     border: 'border-red-200',     badge: 'bg-red-100 text-red-700',         icon: AlertTriangle },
};

const HOUR_OPTIONS = Array.from({ length: 24 }, (_, i) => ({
  value: i,
  label: `${i.toString().padStart(2, '0')}:00`,
  short: `${i.toString().padStart(2, '0')}`,
}));

/* ── Role labels ─────────────────────────────────────────────────── */
const roleLabels = [
  { key: 'frontDesk',    label: 'Front Desk' },
  { key: 'serviceCrew',  label: 'Service Crew' },
  { key: 'kitchenStaff', label: 'Kitchen Staff' },
  { key: 'housekeeping', label: 'Housekeeping' },
];

/* ═════════════════════════════════════════════════════════════════════ */
export default function ResourcePlanner() {
  const [startHour, setStartHour] = useState(8);
  const [endHour, setEndHour]     = useState(20);
  const [data, setData]           = useState([]);
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState(null);
  const [selectedIdx, setSelectedIdx] = useState(0);

  /* ── Fetch whenever the time range changes ── */
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data: res, ok, error: err } = await fetchHourlyResources(startHour, endHour);
    if (ok && res) {
      setData(res);
      setSelectedIdx(0);
    } else {
      setError(err || 'Failed to load hourly resources');
      setData([]);
    }
    setLoading(false);
  }, [startHour, endHour]);

  useEffect(() => { load(); }, [load]);

  const selected = data[selectedIdx] || null;
  const cfg = selected ? (statusConfig[selected.staffing.status] || statusConfig.optimal) : null;
  const StatusIcon = cfg?.icon || CheckCircle;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/60 p-6 card-hover relative overflow-hidden">
      <div className="absolute top-0 left-0 w-72 h-72 bg-gradient-to-br from-primary-50 to-transparent rounded-full -translate-y-36 -translate-x-36 opacity-50" />

      <div className="relative">
        {/* ── Header ── */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-6 gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-gradient-to-br from-primary-500 to-primary-700 rounded-xl flex items-center justify-center">
              <Shield className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Resource Planner</h2>
              <p className="text-xs text-slate-500">
                Select a time range to see staffing & provisions per hour
              </p>
            </div>
          </div>

          {/* ── Time Range Picker ── */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={startHour}
                onChange={(e) => {
                  const v = +e.target.value;
                  setStartHour(v);
                  if (endHour <= v) setEndHour(Math.min(v + 1, 23));
                }}
                className="bg-transparent text-sm font-semibold text-slate-700 outline-none cursor-pointer"
              >
                {HOUR_OPTIONS.filter(h => h.value < 23).map(h => (
                  <option key={h.value} value={h.value}>{h.label}</option>
                ))}
              </select>
            </div>
            <span className="text-sm text-slate-400 font-medium">to</span>
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={endHour}
                onChange={(e) => setEndHour(+e.target.value)}
                className="bg-transparent text-sm font-semibold text-slate-700 outline-none cursor-pointer"
              >
                {HOUR_OPTIONS.filter(h => h.value > startHour).map(h => (
                  <option key={h.value} value={h.value}>{h.label}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* ── Error ── */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 mb-4 text-sm text-red-600">
            {error}
          </div>
        )}

        {/* ── Loading ── */}
        {loading && (
          <div className="flex items-center justify-center py-16 text-slate-400">
            <Loader className="w-6 h-6 animate-spin mr-2" />
            <span className="text-sm font-medium">Loading predictions…</span>
          </div>
        )}

        {/* ── Content ── */}
        {!loading && data.length > 0 && (
          <>
            {/* Hour Selector Tabs */}
            <div className="mb-6">
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setSelectedIdx(Math.max(0, selectedIdx - 1))}
                  disabled={selectedIdx === 0}
                  className="p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-30 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4 text-slate-500" />
                </button>

                <div className="flex-1 flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
                  {data.map((item, i) => (
                    <button
                      key={item.hour}
                      onClick={() => setSelectedIdx(i)}
                      className={`flex-shrink-0 flex flex-col items-center px-3 py-2 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                        i === selectedIdx
                          ? 'bg-primary-600 text-white shadow-md shadow-primary-500/25'
                          : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200/60'
                      }`}
                    >
                      <span className="text-xs opacity-75">{item.label}</span>
                      <span className="font-bold tabular-nums">{item.predictedCrowd}</span>
                      <span className="text-[10px] opacity-60">people</span>
                    </button>
                  ))}
                </div>

                <button
                  onClick={() => setSelectedIdx(Math.min(data.length - 1, selectedIdx + 1))}
                  disabled={selectedIdx === data.length - 1}
                  className="p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-30 transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4 text-slate-500" />
                </button>
              </div>
            </div>

            {/* ── Selected Hour Details ── */}
            {selected && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* LEFT — Staffing */}
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <Users className="w-4 h-4 text-primary-500" />
                    <h3 className="text-sm font-bold text-slate-800">
                      Staffing at {selected.label}
                    </h3>
                  </div>

                  {/* Main metric */}
                  <div className={`${cfg.bg} border ${cfg.border} rounded-xl p-4 mb-4`}>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs text-slate-500 font-medium mb-0.5">Required Staff</p>
                        <div className="flex items-end gap-1.5">
                          <span className="text-3xl font-bold text-slate-900">{selected.staffing.total}</span>
                          <span className="text-sm text-slate-400 mb-0.5">members</span>
                        </div>
                      </div>
                      <span className={`inline-flex items-center gap-1 ${cfg.badge} text-xs font-semibold px-2.5 py-1 rounded-full`}>
                        <StatusIcon className="w-3 h-3" />
                        {selected.staffing.label}
                      </span>
                    </div>
                  </div>

                  {/* Breakdown */}
                  <div className="space-y-2.5">
                    {roleLabels.map(({ key, label }) => {
                      const count = selected.staffing.breakdown[key];
                      return (
                        <div key={key} className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Users className="w-3.5 h-3.5 text-slate-400" />
                            <span className="text-sm text-slate-600">{label}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="w-20 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-primary-500 rounded-full transition-all duration-500"
                                style={{ width: `${(count / selected.staffing.total) * 100}%` }}
                              />
                            </div>
                            <span className="text-sm font-semibold text-slate-700 w-4 text-right tabular-nums">
                              {count}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Predicted crowd context */}
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
                    <span>Predicted crowd: <strong className="text-slate-600">{selected.predictedCrowd}</strong> people</span>
                    <span>Actual: <strong className="text-slate-600">{selected.actualCrowd}</strong></span>
                  </div>
                </div>

                {/* RIGHT — Menu */}
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <UtensilsCrossed className="w-4 h-4 text-orange-500" />
                    <h3 className="text-sm font-bold text-slate-800">
                      Provisions at {selected.label}
                    </h3>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {selected.menu.map((item) => {
                      const { Icon, gradient } = menuIconMap[item.name] || {
                        Icon: UtensilsCrossed,
                        gradient: 'from-slate-400 to-slate-600',
                      };
                      return (
                        <div
                          key={item.name}
                          className="bg-slate-50/80 hover:bg-white border border-slate-200/60 rounded-xl p-3 text-center transition-all duration-200 group hover:shadow-md hover:border-slate-200"
                        >
                          <div
                            className={`w-9 h-9 mx-auto mb-2 bg-gradient-to-br ${gradient} rounded-xl flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform duration-200`}
                          >
                            <Icon className="w-4 h-4 text-white" strokeWidth={1.8} />
                          </div>
                          <p className="text-xs font-semibold text-slate-700">{item.name}</p>
                          <p className="text-xl font-bold text-primary-600 mt-0.5 tabular-nums">
                            {item.quantity}
                          </p>
                          <p className="text-[10px] text-slate-400 font-medium">{item.unit}</p>
                        </div>
                      );
                    })}
                  </div>

                  <p className="text-xs text-slate-400 mt-4 pt-3 border-t border-slate-100">
                    Quantities scaled by predicted crowd for {selected.label}.
                  </p>
                </div>
              </div>
            )}
          </>
        )}

        {/* Empty state */}
        {!loading && !error && data.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-slate-400">
            <Clock className="w-10 h-10 mb-2 opacity-20" />
            <p className="text-sm font-medium">Select a time range to view resource plan</p>
          </div>
        )}
      </div>
    </div>
  );
}
