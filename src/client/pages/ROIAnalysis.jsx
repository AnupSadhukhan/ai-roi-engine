import React, { useEffect, useState } from 'react';
import { useApi } from '../hooks/useApi';
import ROIGauge from '../components/ROIGauge';
import SavingsCalculator from '../components/SavingsCalculator';
import { formatCurrency, formatNumber } from '../utils/formatters';
import {
  TrendingUp,
  DollarSign,
  PieChart,
  Download,
  Calendar,
  ArrowRight,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';

const DEMO_ROI = {
  totalRoi: 287,
  costs: {
    copilot: { name: 'GitHub Copilot', monthly: 4750, annual: 57000 },
    cursor: { name: 'Cursor Pro', monthly: 2000, annual: 24000 },
    chatgpt: { name: 'ChatGPT Team', monthly: 1500, annual: 18000 },
    total: { monthly: 8250, annual: 99000 },
  },
  gains: {
    timeSaved: { hours: 8420, dollarValue: 631500 },
    fasterDelivery: { hours: 2100, dollarValue: 157500 },
    reducedBugs: { hours: 1200, dollarValue: 90000 },
    total: { hours: 11720, dollarValue: 879000 },
  },
  projections: [
    { year: 'Year 1', cost: 99000, savings: 879000, netROI: 787 },
    { year: 'Year 2', cost: 105000, savings: 1020000, netROI: 871 },
    { year: 'Year 3', cost: 112000, savings: 1180000, netROI: 954 },
  ],
};

export default function ROIAnalysis() {
  const { get } = useApi();
  const [data, setData] = useState(DEMO_ROI);

  useEffect(() => {
    (async () => {
      try {
        const res = await get('/api/roi/detailed');
        if (res) setData(res);
      } catch {}
    })();
  }, []);

  const costBreakdown = [
    { name: data.costs.copilot.name, value: data.costs.copilot.annual },
    { name: data.costs.cursor.name, value: data.costs.cursor.annual },
    { name: data.costs.chatgpt.name, value: data.costs.chatgpt.annual },
  ];

  const gainBreakdown = [
    { name: 'Time Saved', value: data.gains.timeSaved.dollarValue },
    { name: 'Faster Delivery', value: data.gains.fasterDelivery.dollarValue },
    { name: 'Reduced Bugs', value: data.gains.reducedBugs.dollarValue },
  ];

  return (
    <div className="p-6 lg:p-8 max-w-[1440px] mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">ROI Analysis</h1>
          <p className="text-sm text-gray-500 mt-0.5">Deep dive into the return on your AI tool investments</p>
        </div>
        <button className="btn-secondary flex items-center gap-2">
          <Download className="w-4 h-4" />
          Export Report
        </button>
      </div>

      {/* ROI Gauge + summary */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="card flex flex-col items-center justify-center py-8">
          <ROIGauge value={data.totalRoi} size={220} />
          <p className="text-sm text-gray-500 mt-4 text-center">
            For every $1 spent on AI tools, you gain ${((data.totalRoi / 100) + 1).toFixed(2)}
          </p>
        </div>

        {/* Cost summary */}
        <div className="card">
          <div className="flex items-center gap-2 mb-4">
            <DollarSign className="w-5 h-5 text-danger-500" />
            <h3 className="section-title">AI Tool Costs</h3>
          </div>
          <p className="text-3xl font-bold text-gray-900 mb-4">
            {formatCurrency(data.costs.total.annual, true)}
            <span className="text-sm font-normal text-gray-500 ml-1">/year</span>
          </p>
          <div className="space-y-3">
            {costBreakdown.map((item) => (
              <div key={item.name} className="flex items-center justify-between">
                <span className="text-sm text-gray-600">{item.name}</span>
                <span className="text-sm font-semibold text-gray-900">{formatCurrency(item.value, true)}</span>
              </div>
            ))}
          </div>
          <div className="border-t border-gray-100 mt-3 pt-3 flex justify-between">
            <span className="text-sm font-medium text-gray-500">Monthly</span>
            <span className="text-sm font-bold text-gray-900">{formatCurrency(data.costs.total.monthly)}</span>
          </div>
        </div>

        {/* Gains summary */}
        <div className="card">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="w-5 h-5 text-success-500" />
            <h3 className="section-title">Productivity Gains</h3>
          </div>
          <p className="text-3xl font-bold text-success-600 mb-4">
            {formatCurrency(data.gains.total.dollarValue, true)}
            <span className="text-sm font-normal text-gray-500 ml-1">/year</span>
          </p>
          <div className="space-y-3">
            {gainBreakdown.map((item) => (
              <div key={item.name} className="flex items-center justify-between">
                <span className="text-sm text-gray-600">{item.name}</span>
                <span className="text-sm font-semibold text-success-600">{formatCurrency(item.value, true)}</span>
              </div>
            ))}
          </div>
          <div className="border-t border-gray-100 mt-3 pt-3 flex justify-between">
            <span className="text-sm font-medium text-gray-500">Hours saved</span>
            <span className="text-sm font-bold text-gray-900">{formatNumber(data.gains.total.hours)}/yr</span>
          </div>
        </div>
      </div>

      {/* Projections */}
      <div className="card">
        <div className="flex items-center gap-2 mb-6">
          <Calendar className="w-5 h-5 text-gray-400" />
          <div>
            <h3 className="section-title">Projected Savings</h3>
            <p className="section-subtitle">3-year cost vs. savings forecast</p>
          </div>
        </div>
        <div className="grid lg:grid-cols-2 gap-8">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data.projections} barGap={4}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
              <XAxis dataKey="year" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={{ stroke: '#E2E8F0' }} tickLine={false} />
              <YAxis tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}K`} />
              <Tooltip formatter={(v) => formatCurrency(v)} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="cost" name="AI Tool Cost" fill="#F87171" radius={[4, 4, 0, 0]} />
              <Bar dataKey="savings" name="Productivity Savings" fill="#34D399" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>

          <div className="space-y-4">
            {data.projections.map((p) => (
              <div key={p.year} className="flex items-center gap-4 p-4 bg-gray-50 rounded-xl">
                <div className="flex-1">
                  <p className="text-sm font-semibold text-gray-900">{p.year}</p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Cost: {formatCurrency(p.cost, true)} | Savings: {formatCurrency(p.savings, true)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-success-600">
                    {formatCurrency(p.savings - p.cost, true)}
                  </p>
                  <p className="text-xs text-gray-400">net savings</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Savings calculator */}
      <SavingsCalculator
        defaults={{ devCount: 35, hourlyRate: 75, toolCostPerDev: 39, productivityGainPct: 15 }}
      />
    </div>
  );
}
