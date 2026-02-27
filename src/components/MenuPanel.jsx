import { useState, useMemo } from 'react';
import {
  UtensilsCrossed,
  Coffee,
  Sandwich,
  Cookie,
  GlassWater,
  Salad,
  Cake,
  TrendingUp,
} from 'lucide-react';
import HourDropdown from './HourDropdown';

/* ── Icon + color map ─────────────────────────────────── */
const menuIconMap = {
  Coffee:     { Icon: Coffee,     gradient: 'from-amber-400 to-amber-600' },
  Sandwiches: { Icon: Sandwich,   gradient: 'from-orange-400 to-orange-600' },
  Snacks:     { Icon: Cookie,     gradient: 'from-rose-400 to-rose-600' },
  Beverages:  { Icon: GlassWater, gradient: 'from-sky-400 to-sky-600' },
  Salads:     { Icon: Salad,      gradient: 'from-emerald-400 to-emerald-600' },
  Desserts:   { Icon: Cake,       gradient: 'from-pink-400 to-pink-600' },
};

/* ── Base menu quantities (at 30 people baseline) ──────── */
const BASE_MENU = [
  { name: 'Coffee',     base: 95,  min: 10, unit: 'cups' },
  { name: 'Sandwiches', base: 72,  min: 8,  unit: 'units' },
  { name: 'Snacks',     base: 88,  min: 8,  unit: 'units' },
  { name: 'Beverages',  base: 65,  min: 5,  unit: 'bottles' },
  { name: 'Salads',     base: 42,  min: 5,  unit: 'units' },
  { name: 'Desserts',   base: 35,  min: 3,  unit: 'units' },
];

/* ── Compute menu from crowd (mirrors backend logic) ──── */
function computeMenu(predicted) {
  const factor = Math.max(predicted, 1) / 30;
  return BASE_MENU.map((item) => ({
    name: item.name,
    quantity: Math.max(item.min, Math.round(item.base * factor)),
    unit: item.unit,
  }));
}

/* ═══════════════════════════════════════════════════════════ */
export default function MenuPanel({ forecastHours }) {
  const [selectedIdx, setSelectedIdx] = useState(0);

  const hasData = forecastHours && forecastHours.length > 0;
  const selected = hasData ? forecastHours[selectedIdx] : null;

  const menu = useMemo(
    () => (selected ? computeMenu(selected.predicted) : []),
    [selected],
  );

  return (
    <div className="bg-white rounded-2xl border border-slate-200/60 p-6 card-hover relative overflow-hidden h-full">
      <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-bl from-orange-50 to-transparent rounded-full -translate-y-32 translate-x-32 opacity-50" />

      <div className="relative">
        {/* ── Header ── */}
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-gradient-to-br from-orange-400 to-orange-600 rounded-xl flex items-center justify-center">
              <UtensilsCrossed className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Provisions Plan</h2>
              <p className="text-xs text-slate-500">Menu stock per hour</p>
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
            <p className="text-xs mt-1">Run the simulation to see provision recommendations</p>
          </div>
        )}

        {/* ── Content ── */}
        {hasData && selected && menu.length > 0 && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {menu.map((item) => {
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
              Quantities scaled for <strong className="text-slate-600">{selected.predicted}</strong> predicted visitors at {selected.hour}.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
