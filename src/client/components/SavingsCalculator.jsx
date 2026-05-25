import React, { useState, useMemo } from 'react';
import { formatCurrency, formatPercent } from '../utils/formatters';
import { Calculator, Users, DollarSign, Cpu } from 'lucide-react';

/**
 * Interactive what-if savings calculator.
 *
 * Props:
 *  - defaults: { devCount, hourlyRate, toolCostPerDev, productivityGainPct }
 */
export default function SavingsCalculator({ defaults = {} }) {
  const [devCount, setDevCount] = useState(defaults.devCount || 25);
  const [hourlyRate, setHourlyRate] = useState(defaults.hourlyRate || 75);
  const [toolCost, setToolCost] = useState(defaults.toolCostPerDev || 39);
  const [gainPct, setGainPct] = useState(defaults.productivityGainPct || 15);

  const calc = useMemo(() => {
    const monthlyHoursPerDev = 160;
    const hoursSavedPerDev = monthlyHoursPerDev * (gainPct / 100);
    const monthlySavingsPerDev = hoursSavedPerDev * hourlyRate;
    const monthlyToolCostTotal = toolCost * devCount;
    const monthlyGrossGain = monthlySavingsPerDev * devCount;
    const monthlyNetSavings = monthlyGrossGain - monthlyToolCostTotal;
    const annualSavings = monthlyNetSavings * 12;
    const annualCost = monthlyToolCostTotal * 12;
    const roi = annualCost > 0 ? (annualSavings / annualCost) * 100 : 0;
    const paybackDays = monthlyNetSavings > 0 ? (monthlyToolCostTotal / (monthlyNetSavings / 30)).toFixed(0) : '---';

    return {
      hoursSavedPerDev: hoursSavedPerDev.toFixed(1),
      monthlySavings: monthlyNetSavings,
      annualSavings,
      annualCost,
      roi,
      paybackDays,
    };
  }, [devCount, hourlyRate, toolCost, gainPct]);

  const SliderInput = ({ label, value, onChange, min, max, step, prefix, suffix, icon: Icon }) => (
    <div>
      <div className="flex items-center justify-between mb-2">
        <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
          {Icon && <Icon className="w-4 h-4 text-gray-400" />}
          {label}
        </label>
        <span className="text-sm font-semibold text-gray-900">
          {prefix}{value}{suffix}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-gray-200 accent-brand-500"
      />
      <div className="flex justify-between text-xs text-gray-400 mt-1">
        <span>{prefix}{min}{suffix}</span>
        <span>{prefix}{max}{suffix}</span>
      </div>
    </div>
  );

  return (
    <div className="card">
      <div className="flex items-center gap-2 mb-6">
        <div className="w-9 h-9 rounded-lg bg-brand-50 flex items-center justify-center">
          <Calculator className="w-5 h-5 text-brand-600" />
        </div>
        <div>
          <h3 className="section-title">Savings Calculator</h3>
          <p className="section-subtitle">Adjust assumptions to model scenarios</p>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-8">
        {/* Inputs */}
        <div className="space-y-6">
          <SliderInput
            label="Number of Developers"
            icon={Users}
            value={devCount}
            onChange={setDevCount}
            min={1}
            max={500}
            step={1}
            prefix=""
            suffix=""
          />
          <SliderInput
            label="Average Hourly Cost"
            icon={DollarSign}
            value={hourlyRate}
            onChange={setHourlyRate}
            min={25}
            max={200}
            step={5}
            prefix="$"
            suffix="/hr"
          />
          <SliderInput
            label="AI Tool Cost per Dev"
            icon={Cpu}
            value={toolCost}
            onChange={setToolCost}
            min={0}
            max={200}
            step={1}
            prefix="$"
            suffix="/mo"
          />
          <SliderInput
            label="Productivity Gain"
            value={gainPct}
            onChange={setGainPct}
            min={1}
            max={50}
            step={1}
            prefix=""
            suffix="%"
          />
        </div>

        {/* Results */}
        <div className="bg-gray-50 rounded-xl p-6 space-y-4">
          <h4 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">Projected Results</h4>

          <div className="grid grid-cols-2 gap-4">
            <ResultBox
              label="Monthly Savings"
              value={formatCurrency(calc.monthlySavings, true)}
              positive={calc.monthlySavings > 0}
            />
            <ResultBox
              label="Annual Savings"
              value={formatCurrency(calc.annualSavings, true)}
              positive={calc.annualSavings > 0}
              highlight
            />
            <ResultBox
              label="ROI"
              value={`${calc.roi.toFixed(0)}%`}
              positive={calc.roi > 100}
            />
            <ResultBox
              label="Payback Period"
              value={`${calc.paybackDays} days`}
              positive={Number(calc.paybackDays) < 60}
            />
          </div>

          <div className="border-t border-gray-200 pt-4 mt-4">
            <p className="text-xs text-gray-500">
              Based on {calc.hoursSavedPerDev} hours saved per developer per month.
              Annual AI tool cost: {formatCurrency(calc.annualCost, true)}.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function ResultBox({ label, value, positive, highlight }) {
  return (
    <div className={`rounded-lg p-4 ${highlight ? 'bg-brand-50 border border-brand-100' : 'bg-white border border-gray-100'}`}>
      <p className="text-xs text-gray-500 mb-1">{label}</p>
      <p className={`text-xl font-bold ${positive ? 'text-success-600' : 'text-danger-500'}`}>
        {value}
      </p>
    </div>
  );
}
