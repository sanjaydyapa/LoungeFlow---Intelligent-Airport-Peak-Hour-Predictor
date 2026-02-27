import { useState, useMemo } from 'react';
import {
  Users,
  Shield,
  AlertTriangle,
  CheckCircle,
  Activity,
  TrendingUp,
} from 'lucide-react';
import HourDropdown from './HourDropdown';

/* ── Status config ─────────────────────────────────────── */
const statusConfig = {
  optimal:  { bg: 'bg-emerald-50', border: 'border-emerald-200', badge: 'bg-emerald-100 text-emerald-700', icon: CheckCircle },
  moderate: { bg: 'bg-blue-50',    border: 'border-blue-200',    badge: 'bg-blue-100 text-blue-700',       icon: Activity },
  high:     { bg: 'bg-amber-50',   border: 'border-amber-200',   badge: 'bg-amber-100 text-amber-700',     icon: AlertTriangle },
  critical: { bg: 'bg-red-50',     border: 'border-red-200',     badge: 'bg-red-100 text-red-700',         icon: AlertTriangle },
};

/* ── Role labels ──────────────────────────────────────── */
const roleLabels = [
  { key: 'frontDesk',    label: 'Front Desk' },
  { key: 'serviceCrew',  label: 'Service Crew' },
  { key: 'kitchenStaff', label: 'Kitchen Staff' },
  { key: 'housekeeping', label: 'Housekeeping' },
];

/* ── Compute staffing from crowd (mirrors backend logic) ── */
function computeStaffing(predicted) {
  let total, status, label;
  if (predicted > 50) {
    total = 10; status = 'critical'; label = 'Critical Load';
  } else if (predicted > 30) {
    total = 8; status = 'high'; label = 'High Demand';
  } else if (predicted > 15) {
    total = 5; status = 'moderate'; label = 'Moderate';
  } else {
    total = 3; status = 'optimal'; label = 'Optimal';
  }

  const breakdown = {
    frontDesk:    Math.max(1, Math.round(total * 0.25)),
    serviceCrew:  Math.max(1, Math.round(total * 0.375)),
    kitchenStaff: Math.max(1, Math.round(total * 0.25)),
    housekeeping: Math.max(1, Math.round(total * 0.125)),
  };

  return { total, status, label, breakdown };
}

/* ═══════════════════════════════════════════════════════════ */
export default function StaffingPanel({ forecastHours }) {
  const [selectedIdx, setSelectedIdx] = useState(0);

  const hasData = forecastHours && forecastHours.length > 0;
  const selected = hasData ? forecastHours[selectedIdx] : null;

  const staffing = useMemo(
    () => (selected ? computeStaffing(selected.predicted) : null),
    [selected],
  );

  const cfg = staffing
    ? statusConfig[staffing.status] || statusConfig.optimal
    : null;
  const StatusIcon = cfg?.icon || CheckCircle;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/60 p-6 card-hover relative overflow-hidden h-full">
      <div className="absolute top-0 left-0 w-64 h-64 bg-gradient-to-br from-primary-50 to-transparent rounded-full -translate-y-32 -translate-x-32 opacity-50" />

      <div className="relative">
        {/* ── Header ── */}
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-gradient-to-br from-primary-500 to-primary-700 rounded-xl flex items-center justify-center">
              <Shield className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Staffing Plan</h2>
              <p className="text-xs text-slate-500">Staff allocation per hour</p>
            </div>
          </div>

          {/* ── Hour dropdown ── */}
          {hasData && (
            <HourDropdown
              forecastHours={forecastHours}
              selectedIdx={selectedIdx}
              onChange={setSelectedIdx}
            />
          )}
        </div>

        {/* ── Empty state ── */}
        {!hasData && (
          <div className="flex flex-col items-center justify-center py-14 text-slate-400">
            <TrendingUp className="w-10 h-10 mb-2 opacity-20" />
            <p className="text-sm font-medium">No forecast data</p>
            <p className="text-xs mt-1">Run the simulation to see staffing recommendations</p>
          </div>
        )}

        {/* ── Content ── */}
        {hasData && selected && staffing && cfg && (
          <>
            {/* Main metric */}
            <div className={`${cfg.bg} border ${cfg.border} rounded-xl p-4 mb-4`}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-500 font-medium mb-0.5">Required Staff</p>
                  <div className="flex items-end gap-1.5">
                    <span className="text-3xl font-bold text-slate-900">{staffing.total}</span>
                    <span className="text-sm text-slate-400 mb-0.5">members</span>
                  </div>
                </div>
                <span className={`inline-flex items-center gap-1 ${cfg.badge} text-xs font-semibold px-2.5 py-1 rounded-full`}>
                  <StatusIcon className="w-3 h-3" />
                  {staffing.label}
                </span>
              </div>
            </div>

            {/* Role breakdown */}
            <div className="space-y-2.5">
              {roleLabels.map(({ key, label }) => {
                const count = staffing.breakdown[key];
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
                          style={{ width: `${(count / staffing.total) * 100}%` }}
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

            {/* Crowd context */}
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
              <span>
                Predicted: <strong className="text-slate-600">{selected.predicted}</strong> people
              </span>
              {selected.actual != null && (
                <span>
                  Actual: <strong className="text-slate-600">{selected.actual}</strong>
                </span>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
