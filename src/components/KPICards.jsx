import { Users, TrendingUp, Zap, BarChart3 } from 'lucide-react';

export default function KPICards({ kpiData, simActive }) {
  const hasData = simActive && kpiData.currentCrowd != null;

  const cards = [
    {
      title: 'Current Crowd',
      value: hasData ? kpiData.currentCrowd : '--',
      suffix: hasData ? 'people' : '',
      icon: Users,
      color: 'primary',
      bgGradient: 'from-primary-500 to-primary-600',
      change: hasData ? 'Live' : 'Waiting',
      changeUp: hasData,
    },
    {
      title: 'Next Hour Prediction',
      value: hasData ? kpiData.nextHourPrediction : '--',
      suffix: hasData ? 'people' : '',
      icon: TrendingUp,
      color: 'violet',
      bgGradient: 'from-violet-500 to-violet-600',
      change: hasData
        ? (kpiData.nextHourPrediction >= kpiData.currentCrowd
            ? `+${kpiData.nextHourPrediction - kpiData.currentCrowd}`
            : `${kpiData.nextHourPrediction - kpiData.currentCrowd}`)
        : 'Waiting',
      changeUp: hasData ? kpiData.nextHourPrediction >= kpiData.currentCrowd : false,
    },
    {
      title: 'Peak Today',
      value: hasData ? kpiData.peakToday : '--',
      suffix: hasData ? `at ${kpiData.peakTime}` : '',
      icon: Zap,
      color: 'amber',
      bgGradient: 'from-amber-500 to-orange-500',
      change: hasData ? 'Peak' : 'Waiting',
      changeUp: true,
    },
    {
      title: 'Avg Crowd',
      value: hasData ? kpiData.avgDailyCrowd : '--',
      suffix: hasData ? 'people/hr' : '',
      icon: BarChart3,
      color: 'emerald',
      bgGradient: 'from-emerald-500 to-emerald-600',
      change: hasData ? 'Avg' : 'Waiting',
      changeUp: true,
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.title}
            className="card-hover bg-white rounded-2xl border border-slate-200/60 p-5 relative overflow-hidden"
          >
            {/* Decorative gradient blob */}
            <div
              className={`absolute -top-8 -right-8 w-24 h-24 bg-gradient-to-br ${card.bgGradient} rounded-full opacity-10 blur-xl`}
            />

            <div className="relative">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-medium text-slate-500">{card.title}</span>
                <div
                  className={`w-9 h-9 bg-gradient-to-br ${card.bgGradient} rounded-xl flex items-center justify-center shadow-lg`}
                >
                  <Icon className="w-4 h-4 text-white" />
                </div>
              </div>

              <div className="flex items-end gap-2">
                <span className="text-3xl font-bold text-slate-900">{card.value}</span>
                <span className="text-sm text-slate-400 mb-1">{card.suffix}</span>
              </div>

              <div className="mt-2 flex items-center gap-1">
                <span
                  className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                    card.changeUp
                      ? 'bg-emerald-50 text-emerald-600'
                      : 'bg-red-50 text-red-500'
                  }`}
                >
                  {card.change}
                </span>
                <span className="text-xs text-slate-400">
                  {hasData ? 'from simulation' : 'for simulation'}
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
