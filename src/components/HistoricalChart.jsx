import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { History } from 'lucide-react';

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const entry = payload[0].payload;
  return (
    <div className="bg-white border border-slate-200 rounded-2xl px-5 py-4 shadow-2xl min-w-[180px]">
      <p className="text-base font-bold text-slate-800 mb-2">{entry.time}</p>
      <div className="flex items-center gap-2">
        <span className="w-2.5 h-2.5 bg-primary-500 rounded-full inline-block" />
        <span className="text-sm text-primary-600 font-semibold">
          Crowd : {payload[0].value} people
        </span>
      </div>
    </div>
  );
}

/* Custom vertical cursor line */
function CustomCursor({ points, height }) {
  if (!points || !points.length) return null;
  const { x } = points[0];
  return (
    <line
      x1={x}
      y1={0}
      x2={x}
      y2={height}
      stroke="#94a3b8"
      strokeWidth={1}
      strokeDasharray="4 4"
    />
  );
}

export default function HistoricalChart({ data }) {
  // Determine tick indices — show roughly 6–8 labels spread evenly
  const tickInterval = data.length <= 8 ? 0 : Math.max(1, Math.floor(data.length / 7));

  return (
    <div className="bg-white rounded-2xl border border-slate-200/60 p-6 card-hover">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-gradient-to-br from-primary-500 to-primary-600 rounded-xl flex items-center justify-center">
            <History className="w-4 h-4 text-white" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Historical Crowd Trend</h2>
            <p className="text-xs text-slate-500">Past 48 hours lounge occupancy</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="w-3 h-0.5 bg-primary-500 rounded-full" />
            <span className="text-xs text-slate-500">Crowd Count</span>
          </div>
          <span className="text-xs text-slate-400 bg-slate-50 px-2.5 py-1 rounded-full font-medium">48h</span>
        </div>
      </div>

      <div className="h-[300px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 15, left: -5, bottom: 5 }}>
            <defs>
              <linearGradient id="historicalGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.18} />
                <stop offset="100%" stopColor="#3b82f6" stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="#f1f5f9"
              vertical={false}
            />
            <XAxis
              dataKey="xLabel"
              type="category"
              allowDuplicatedCategory={false}
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#94a3b8', fontSize: 11, fontWeight: 500 }}
              interval={tickInterval}
              dy={8}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#94a3b8', fontSize: 11 }}
              width={45}
              tickFormatter={(v) => v}
            />
            <Tooltip
              content={<CustomTooltip />}
              cursor={<CustomCursor />}
            />
            <Area
              type="natural"
              dataKey="crowd"
              stroke="#3b82f6"
              strokeWidth={2.5}
              fill="url(#historicalGradient)"
              dot={false}
              activeDot={{
                r: 6,
                fill: '#3b82f6',
                stroke: '#fff',
                strokeWidth: 3,
                filter: 'drop-shadow(0 2px 4px rgba(59,130,246,0.4))',
              }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
