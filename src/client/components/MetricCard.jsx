import React from 'react';
import { getChangeColor, getChangeBgColor, getChangeIcon, formatPercent } from '../utils/formatters';

/**
 * Compact metric card with label, value, change indicator, and optional sparkline.
 *
 * Props:
 *  - label: string
 *  - value: string | number (pre-formatted)
 *  - change: number (percentage change)
 *  - invertDirection: boolean (true when lower is better, e.g. merge time)
 *  - icon: Lucide icon component
 *  - subtitle: optional helper text
 *  - sparkData: optional array of numbers for a tiny sparkline
 */
export default function MetricCard({
  label,
  value,
  change,
  invertDirection = false,
  icon: Icon,
  subtitle,
  sparkData,
}) {
  const colorClass = getChangeColor(change, invertDirection);
  const bgClass = getChangeBgColor(change, invertDirection);
  const arrow = getChangeIcon(change, invertDirection);

  return (
    <div className="card group">
      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            {Icon && (
              <div className="w-8 h-8 rounded-lg bg-brand-50 flex items-center justify-center flex-shrink-0">
                <Icon className="w-4 h-4 text-brand-600" />
              </div>
            )}
            <p className="text-sm font-medium text-gray-500 truncate">{label}</p>
          </div>
          <p className="text-2xl font-bold text-gray-900 mt-2 number-pop">{value}</p>
          {subtitle && <p className="text-xs text-gray-400 mt-1">{subtitle}</p>}
        </div>

        {change != null && (
          <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-semibold ${bgClass}`}>
            <span>{arrow}</span>
            <span>{Math.abs(change).toFixed(1)}%</span>
          </span>
        )}
      </div>

      {/* Mini sparkline */}
      {sparkData && sparkData.length > 1 && (
        <div className="mt-3 h-8">
          <Sparkline data={sparkData} invertDirection={invertDirection} />
        </div>
      )}
    </div>
  );
}

function Sparkline({ data, invertDirection }) {
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const h = 32;
  const w = 120;
  const step = w / (data.length - 1);

  const points = data.map((v, i) => `${i * step},${h - ((v - min) / range) * (h - 4) - 2}`).join(' ');

  const lastVal = data[data.length - 1];
  const firstVal = data[0];
  const isGood = invertDirection ? lastVal < firstVal : lastVal > firstVal;
  const color = isGood ? '#10B981' : '#EF4444';

  return (
    <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
      <polyline fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" points={points} />
    </svg>
  );
}
