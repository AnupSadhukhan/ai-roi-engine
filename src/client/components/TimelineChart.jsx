import React from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  ReferenceArea,
} from 'recharts';
import { formatDate } from '../utils/formatters';

/**
 * Line/area chart showing a metric over time with an AI adoption marker.
 *
 * Props:
 *  - data: [{ date, value, ...extraSeries }]
 *  - adoptionDate: string (ISO date when AI was adopted)
 *  - dataKey: string (default "value")
 *  - title?: string
 *  - yAxisLabel?: string
 *  - height?: number
 *  - color?: string
 *  - showArea?: boolean (default true)
 */
export default function TimelineChart({
  data = [],
  adoptionDate,
  dataKey = 'value',
  title,
  yAxisLabel,
  height = 300,
  color = '#3B82F6',
  showArea = true,
}) {
  const preColor = '#94A3B8';
  const postColor = color;

  // Find index of adoption for shading
  let adoptionIndex = -1;
  if (adoptionDate && data.length) {
    adoptionIndex = data.findIndex((d) => d.date >= adoptionDate);
    if (adoptionIndex < 0) adoptionIndex = data.length;
  }

  const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    const point = payload[0];
    const isPost = adoptionDate && label >= adoptionDate;
    return (
      <div className="bg-white shadow-lg rounded-lg border border-gray-100 p-3 text-sm">
        <p className="text-gray-500 text-xs mb-1">{formatDate(label)}</p>
        <p className="font-semibold text-gray-900">
          {point.value?.toFixed(1)} {yAxisLabel || ''}
        </p>
        <p className={`text-xs mt-0.5 ${isPost ? 'text-brand-600' : 'text-gray-400'}`}>
          {isPost ? 'Post-AI Adoption' : 'Pre-AI Baseline'}
        </p>
      </div>
    );
  };

  return (
    <div className="card">
      {title && <h3 className="section-title mb-4">{title}</h3>}
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={data} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
          <defs>
            <linearGradient id={`grad-${dataKey}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={postColor} stopOpacity={0.15} />
              <stop offset="100%" stopColor={postColor} stopOpacity={0.01} />
            </linearGradient>
            <linearGradient id="gradPre" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={preColor} stopOpacity={0.08} />
              <stop offset="100%" stopColor={preColor} stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 11, fill: '#64748B' }}
            axisLine={{ stroke: '#E2E8F0' }}
            tickLine={false}
            tickFormatter={(v) => formatDate(v, 'short')}
            interval="preserveStartEnd"
          />
          <YAxis
            tick={{ fontSize: 11, fill: '#64748B' }}
            axisLine={false}
            tickLine={false}
            width={45}
            label={
              yAxisLabel
                ? { value: yAxisLabel, angle: -90, position: 'insideLeft', style: { fontSize: 11, fill: '#94A3B8' } }
                : undefined
            }
          />
          <Tooltip content={<CustomTooltip />} />

          {/* Pre-AI shaded region */}
          {adoptionDate && data.length > 0 && (
            <ReferenceArea
              x1={data[0]?.date}
              x2={adoptionDate}
              fill="#F1F5F9"
              fillOpacity={0.5}
            />
          )}

          {/* AI Adoption vertical line */}
          {adoptionDate && (
            <ReferenceLine
              x={adoptionDate}
              stroke="#3B82F6"
              strokeDasharray="6 4"
              strokeWidth={2}
              label={{
                value: 'AI Adopted',
                position: 'top',
                style: { fontSize: 11, fill: '#3B82F6', fontWeight: 600 },
              }}
            />
          )}

          <Area
            type="monotone"
            dataKey={dataKey}
            stroke={postColor}
            strokeWidth={2.5}
            fill={showArea ? `url(#grad-${dataKey})` : 'none'}
            dot={false}
            activeDot={{ r: 5, fill: postColor, stroke: '#fff', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
