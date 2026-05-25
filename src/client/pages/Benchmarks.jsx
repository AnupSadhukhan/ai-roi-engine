import React, { useEffect, useState } from 'react';
import { useApi } from '../hooks/useApi';
import { formatDuration, formatNumber } from '../utils/formatters';
import { Award, TrendingUp, ArrowRight, Info } from 'lucide-react';

const DEMO_BENCHMARKS = [
  {
    metric: 'PR Merge Time',
    unit: 'hours',
    company: 4.2,
    industryAvg: 8.5,
    top25: 3.2,
    bottom25: 14.0,
    percentile: 82,
    invertDirection: true,
  },
  {
    metric: 'Code Review Time',
    unit: 'hours',
    company: 2.1,
    industryAvg: 5.2,
    top25: 1.8,
    bottom25: 9.0,
    percentile: 88,
    invertDirection: true,
  },
  {
    metric: 'Ticket Resolution',
    unit: 'days',
    company: 1.8,
    industryAvg: 3.5,
    top25: 1.2,
    bottom25: 6.5,
    percentile: 78,
    invertDirection: true,
  },
  {
    metric: 'Sprint Velocity',
    unit: 'pts/dev',
    company: 5.9,
    industryAvg: 4.2,
    top25: 6.5,
    bottom25: 2.8,
    percentile: 72,
    invertDirection: false,
  },
  {
    metric: 'PR Throughput',
    unit: 'PRs/dev/week',
    company: 4.1,
    industryAvg: 2.8,
    top25: 4.5,
    bottom25: 1.5,
    percentile: 85,
    invertDirection: false,
  },
  {
    metric: 'Sprint Completion Rate',
    unit: '%',
    company: 94,
    industryAvg: 78,
    top25: 92,
    bottom25: 62,
    percentile: 91,
    invertDirection: false,
  },
];

export default function Benchmarks() {
  const { get } = useApi();
  const [benchmarks, setBenchmarks] = useState(DEMO_BENCHMARKS);

  useEffect(() => {
    (async () => {
      try {
        const res = await get('/api/benchmarks');
        if (res?.benchmarks) setBenchmarks(res.benchmarks);
      } catch {}
    })();
  }, []);

  // Summary stats
  const avgPercentile = Math.round(benchmarks.reduce((s, b) => s + b.percentile, 0) / benchmarks.length);
  const topQuartileCount = benchmarks.filter((b) => b.percentile >= 75).length;
  const bestMetric = [...benchmarks].sort((a, b) => b.percentile - a.percentile)[0];

  return (
    <div className="p-6 lg:p-8 max-w-[1440px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Industry Benchmarks</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          See how your engineering organization compares to industry averages
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="card text-center">
          <Award className="w-8 h-8 text-brand-500 mx-auto mb-2" />
          <p className="text-3xl font-bold text-gray-900">{avgPercentile}th</p>
          <p className="text-sm text-gray-500">Average Percentile</p>
        </div>
        <div className="card text-center">
          <TrendingUp className="w-8 h-8 text-success-500 mx-auto mb-2" />
          <p className="text-3xl font-bold text-gray-900">{topQuartileCount}/{benchmarks.length}</p>
          <p className="text-sm text-gray-500">Metrics in Top 25%</p>
        </div>
        <div className="card text-center">
          <Award className="w-8 h-8 text-warning-500 mx-auto mb-2" />
          <p className="text-3xl font-bold text-gray-900">{bestMetric?.metric}</p>
          <p className="text-sm text-gray-500">Strongest Area ({bestMetric?.percentile}th pct)</p>
        </div>
      </div>

      {/* Benchmark bars */}
      <div className="space-y-4">
        {benchmarks.map((b) => (
          <BenchmarkRow key={b.metric} {...b} />
        ))}
      </div>

      {/* Legend */}
      <div className="card">
        <div className="flex items-center gap-2 mb-3">
          <Info className="w-4 h-4 text-gray-400" />
          <h3 className="text-sm font-semibold text-gray-700">How to read these benchmarks</h3>
        </div>
        <div className="flex flex-wrap gap-6 text-sm text-gray-600">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-brand-500" /> Your company
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-gray-300" /> Industry average
          </div>
          <div className="flex items-center gap-2">
            <span className="w-4 h-1 bg-success-400 rounded" /> Top 25%
          </div>
          <div className="flex items-center gap-2">
            <span className="w-4 h-1 bg-danger-300 rounded" /> Bottom 25%
          </div>
        </div>
        <p className="text-xs text-gray-400 mt-2">
          Benchmarks based on aggregated anonymized data from engineering organizations of similar size and industry.
        </p>
      </div>
    </div>
  );
}

function BenchmarkRow({ metric, unit, company, industryAvg, top25, bottom25, percentile, invertDirection }) {
  // For inverted metrics (lower is better), we need to flip the bar position
  const allVals = [company, industryAvg, top25, bottom25];
  const max = Math.max(...allVals) * 1.15;

  const pctPos = (v) => {
    if (invertDirection) {
      return ((max - v) / max) * 100;
    }
    return (v / max) * 100;
  };

  const getPercentileLabel = (p) => {
    if (p >= 90) return { text: 'Top 10%', color: 'bg-success-100 text-success-700' };
    if (p >= 75) return { text: 'Top 25%', color: 'bg-success-50 text-success-600' };
    if (p >= 50) return { text: 'Above Avg', color: 'bg-brand-50 text-brand-600' };
    if (p >= 25) return { text: 'Below Avg', color: 'bg-warning-50 text-warning-600' };
    return { text: 'Bottom 25%', color: 'bg-danger-50 text-danger-600' };
  };

  const pLabel = getPercentileLabel(percentile);

  return (
    <div className="card">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
        <div>
          <h3 className="font-semibold text-gray-900">{metric}</h3>
          <p className="text-xs text-gray-500">
            Your value: <span className="font-bold text-gray-700">{company} {unit}</span>
            {' | '}Industry avg: {industryAvg} {unit}
          </p>
        </div>
        <span className={`badge ${pLabel.color}`}>
          {pLabel.text} ({percentile}th percentile)
        </span>
      </div>

      {/* Bar visualization */}
      <div className="relative h-10 bg-gray-100 rounded-lg overflow-visible">
        {/* Bottom 25% zone */}
        <div
          className="absolute top-0 h-full bg-danger-50 rounded-l-lg"
          style={{ left: 0, width: `${pctPos(bottom25)}%` }}
        />
        {/* Top 25% zone */}
        <div
          className="absolute top-0 h-full bg-success-50 rounded-r-lg"
          style={{ left: `${pctPos(top25)}%`, right: 0 }}
        />

        {/* Industry average marker */}
        <div
          className="absolute top-0 h-full w-0.5 bg-gray-400"
          style={{ left: `${pctPos(industryAvg)}%` }}
        >
          <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-[10px] text-gray-400 whitespace-nowrap">
            Avg
          </span>
        </div>

        {/* Company marker */}
        <div
          className="absolute top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-brand-500 border-2 border-white shadow-md z-10"
          style={{ left: `${Math.min(Math.max(pctPos(company), 2), 96)}%`, transform: 'translate(-50%, -50%)' }}
        />
      </div>

      {/* Scale labels */}
      <div className="flex justify-between mt-1.5 text-[10px] text-gray-400">
        <span>{invertDirection ? 'Slower' : 'Lower'}</span>
        <span>{invertDirection ? 'Faster' : 'Higher'}</span>
      </div>
    </div>
  );
}
