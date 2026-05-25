import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
  LabelList,
} from 'recharts';

/**
 * Side-by-side bar chart comparing pre-AI vs post-AI metric values.
 *
 * Props:
 *  - data: [{ name, before, after, unit?, invertDirection? }]
 *  - title?: string
 *  - height?: number
 */
export default function BeforeAfterChart({ data = [], title, height = 320 }) {
  const chartData = data.map((d) => {
    const change = d.before !== 0 ? ((d.after - d.before) / Math.abs(d.before)) * 100 : 0;
    const isGood = d.invertDirection ? change < 0 : change > 0;
    return { ...d, change, isGood };
  });

  const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    const item = chartData.find((d) => d.name === label);
    return (
      <div className="bg-white shadow-lg rounded-lg border border-gray-100 p-3 text-sm">
        <p className="font-semibold text-gray-900 mb-1">{label}</p>
        {payload.map((p) => (
          <div key={p.dataKey} className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: p.color }} />
            <span className="text-gray-600">
              {p.dataKey === 'before' ? 'Pre-AI' : 'Post-AI'}: {p.value}
              {item?.unit || ''}
            </span>
          </div>
        ))}
        {item && (
          <p className={`mt-1.5 font-semibold ${item.isGood ? 'text-success-600' : 'text-danger-500'}`}>
            {item.isGood ? 'Improved' : 'Regressed'} {Math.abs(item.change).toFixed(1)}%
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="card">
      {title && <h3 className="section-title mb-4">{title}</h3>}
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={chartData} barGap={4} barCategoryGap="20%">
          <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
          <XAxis
            dataKey="name"
            tick={{ fontSize: 12, fill: '#64748B' }}
            axisLine={{ stroke: '#E2E8F0' }}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 12, fill: '#64748B' }}
            axisLine={false}
            tickLine={false}
            width={50}
          />
          <Tooltip content={<CustomTooltip />} />
          <Legend
            wrapperStyle={{ fontSize: '12px', paddingTop: '12px' }}
            formatter={(val) => (val === 'before' ? 'Pre-AI' : 'Post-AI')}
          />
          <Bar dataKey="before" fill="#CBD5E1" radius={[4, 4, 0, 0]} name="before" />
          <Bar dataKey="after" radius={[4, 4, 0, 0]} name="after">
            {chartData.map((entry, i) => (
              <Cell key={i} fill={entry.isGood ? '#10B981' : '#EF4444'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      {/* Change labels below chart */}
      <div className="flex flex-wrap gap-4 mt-3 pt-3 border-t border-gray-100">
        {chartData.map((d) => (
          <div key={d.name} className="text-center flex-1 min-w-[100px]">
            <p className="text-xs text-gray-500">{d.name}</p>
            <p className={`text-sm font-bold ${d.isGood ? 'text-success-600' : 'text-danger-500'}`}>
              {d.isGood ? '↑' : '↓'} {Math.abs(d.change).toFixed(1)}%
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
