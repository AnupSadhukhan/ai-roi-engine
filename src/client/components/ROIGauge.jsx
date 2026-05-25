import React, { useEffect, useState } from 'react';

/**
 * Circular gauge showing ROI percentage.
 * Color-coded: red (<100%), yellow/amber (100-200%), green (>200%).
 *
 * Props:
 *  - value: number (ROI %, e.g. 287)
 *  - size: number (px, default 200)
 *  - label: string (default "Total ROI")
 */
export default function ROIGauge({ value = 0, size = 200, label = 'Total ROI' }) {
  const [animatedValue, setAnimatedValue] = useState(0);

  useEffect(() => {
    let frame;
    const start = performance.now();
    const duration = 1200;
    const from = 0;
    const to = value;

    function animate(now) {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setAnimatedValue(from + (to - from) * eased);
      if (progress < 1) frame = requestAnimationFrame(animate);
    }
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  // Gauge calculations
  const radius = 80;
  const circumference = 2 * Math.PI * radius;
  const maxDisplay = Math.max(value, 300); // Scale gauge to max 300% or value
  const percent = Math.min(animatedValue / maxDisplay, 1);
  const offset = circumference * (1 - percent * 0.75); // 270 degree arc

  // Color
  let color, bgColor, glowColor;
  if (value < 100) {
    color = '#EF4444';
    bgColor = '#FEE2E2';
    glowColor = 'rgba(239,68,68,0.2)';
  } else if (value < 200) {
    color = '#F59E0B';
    bgColor = '#FEF3C7';
    glowColor = 'rgba(245,158,11,0.2)';
  } else {
    color = '#10B981';
    bgColor = '#D1FAE5';
    glowColor = 'rgba(16,185,129,0.2)';
  }

  const center = size / 2;
  const viewBox = `0 0 ${size} ${size}`;

  return (
    <div className="flex flex-col items-center">
      <svg width={size} height={size} viewBox={viewBox}>
        {/* Background arc */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="#E2E8F0"
          strokeWidth="14"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * 0.25}
          strokeLinecap="round"
          transform={`rotate(135 ${center} ${center})`}
        />
        {/* Colored arc */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="14"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform={`rotate(135 ${center} ${center})`}
          style={{
            filter: `drop-shadow(0 0 6px ${glowColor})`,
            transition: 'stroke 0.3s',
          }}
        />
        {/* Center text */}
        <text
          x={center}
          y={center - 8}
          textAnchor="middle"
          dominantBaseline="middle"
          className="font-bold"
          style={{ fontSize: '36px', fill: color }}
        >
          {Math.round(animatedValue)}%
        </text>
        <text
          x={center}
          y={center + 20}
          textAnchor="middle"
          dominantBaseline="middle"
          style={{ fontSize: '13px', fill: '#64748B' }}
        >
          {label}
        </text>
      </svg>
    </div>
  );
}
