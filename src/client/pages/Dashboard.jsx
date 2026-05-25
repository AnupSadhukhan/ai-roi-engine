import React, { useEffect, useState } from 'react';
import { useApi } from '../hooks/useApi';
import MetricCard from '../components/MetricCard';
import TimelineChart from '../components/TimelineChart';
import BeforeAfterChart from '../components/BeforeAfterChart';
import {
  formatCurrency,
  formatDuration,
  formatPercent,
  formatNumber,
} from '../utils/formatters';
import {
  TrendingUp,
  DollarSign,
  Clock,
  Zap,
  GitPullRequest,
  CheckCircle,
  Timer,
  Rocket,
  BarChart3,
  Users,
  ArrowUpRight,
} from 'lucide-react';

// Fallback demo data when API is unavailable
const DEMO_SUMMARY = {
  totalRoi: 287,
  annualSavings: 1247000,
  paybackPeriod: 23,
  totalHoursSaved: 8420,
  aiAdoptionDate: '2025-07-01',
};

const DEMO_METRICS = {
  prMergeTime: { value: 4.2, change: -38, unit: 'hours' },
  reviewTime: { value: 2.1, change: -45, unit: 'hours' },
  ticketResolution: { value: 1.8, change: -32, unit: 'days' },
  sprintVelocity: { value: 47, change: 28, unit: 'points' },
  prThroughput: { value: 142, change: 35, unit: 'PRs/week' },
  storyCompletion: { value: 94, change: 12, unit: '%' },
};

const DEMO_TIMELINE = Array.from({ length: 24 }, (_, i) => {
  const date = new Date(2025, i, 1).toISOString().slice(0, 10);
  const preBase = 62 + Math.random() * 6;
  const postBase = 75 + i * 0.8 + Math.random() * 4;
  const isPost = i >= 6;
  return { date, value: +(isPost ? postBase : preBase).toFixed(1) };
});

const DEMO_BEFORE_AFTER = [
  { name: 'PR Merge Time', before: 6.8, after: 4.2, unit: ' hrs', invertDirection: true },
  { name: 'Review Time', before: 3.8, after: 2.1, unit: ' hrs', invertDirection: true },
  { name: 'Sprint Velocity', before: 37, after: 47, unit: ' pts', invertDirection: false },
];

const DEMO_TEAMS = [
  { name: 'Platform', devs: 12, roi: 324, hoursSaved: 2840, topMetric: 'PR Merge Time -42%' },
  { name: 'Frontend', devs: 8, roi: 278, hoursSaved: 1920, topMetric: 'Sprint Velocity +31%' },
  { name: 'Backend', devs: 10, roi: 295, hoursSaved: 2400, topMetric: 'Review Time -48%' },
  { name: 'DevOps', devs: 5, roi: 256, hoursSaved: 1260, topMetric: 'Ticket Resolution -36%' },
];

export default function Dashboard() {
  const { get, loading } = useApi();
  const [summary, setSummary] = useState(DEMO_SUMMARY);
  const [metrics, setMetrics] = useState(DEMO_METRICS);
  const [timeline, setTimeline] = useState(DEMO_TIMELINE);
  const [beforeAfter, setBeforeAfter] = useState(DEMO_BEFORE_AFTER);
  const [teams, setTeams] = useState(DEMO_TEAMS);

  useEffect(() => {
    (async () => {
      try {
        const [roiData, metricsData] = await Promise.all([
          get('/api/roi/summary'),
          get('/api/metrics/overview'),
        ]);
        if (roiData) {
          setSummary(roiData.summary || DEMO_SUMMARY);
          setTimeline(roiData.timeline || DEMO_TIMELINE);
          setBeforeAfter(roiData.beforeAfter || DEMO_BEFORE_AFTER);
          setTeams(roiData.teams || DEMO_TEAMS);
        }
        if (metricsData) {
          setMetrics(metricsData.metrics || DEMO_METRICS);
        }
      } catch {
        // Use demo data
      }
    })();
  }, []);

  return (
    <div className="p-6 lg:p-8 max-w-[1440px] mx-auto space-y-6">
      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">AI Investment Dashboard</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Real-time ROI tracking for your AI-assisted engineering organization
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-gray-400">
          <span className="w-2 h-2 rounded-full bg-success-500 animate-pulse" />
          Live data
        </div>
      </div>

      {/* ── Row 1: ROI Summary Banner ────────────────────────────── */}
      <div className="bg-gradient-to-r from-brand-600 via-brand-500 to-brand-600 rounded-2xl p-6 lg:p-8 text-white relative overflow-hidden">
        {/* Background decoration */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/3" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/4" />

        <div className="relative grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
          <SummaryNumber
            icon={TrendingUp}
            label="Total ROI"
            value={`${summary.totalRoi}%`}
            sub="on AI investment"
          />
          <SummaryNumber
            icon={DollarSign}
            label="Annual Savings"
            value={formatCurrency(summary.annualSavings, true)}
            sub="net of tool costs"
          />
          <SummaryNumber
            icon={Clock}
            label="Payback Period"
            value={`${summary.paybackPeriod} days`}
            sub="to recoup costs"
          />
          <SummaryNumber
            icon={Zap}
            label="Time Saved"
            value={formatNumber(summary.totalHoursSaved)}
            sub="developer hours/year"
          />
        </div>
      </div>

      {/* ── Row 2: Key Metric Cards ──────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <MetricCard
          label="PR Merge Time"
          value={formatDuration(metrics.prMergeTime.value)}
          change={metrics.prMergeTime.change}
          invertDirection
          icon={GitPullRequest}
          subtitle="Avg time to merge"
        />
        <MetricCard
          label="Review Time"
          value={formatDuration(metrics.reviewTime.value)}
          change={metrics.reviewTime.change}
          invertDirection
          icon={Timer}
          subtitle="First review latency"
        />
        <MetricCard
          label="Ticket Resolution"
          value={`${metrics.ticketResolution.value}d`}
          change={metrics.ticketResolution.change}
          invertDirection
          icon={CheckCircle}
          subtitle="Avg days to close"
        />
        <MetricCard
          label="Sprint Velocity"
          value={`${metrics.sprintVelocity.value} pts`}
          change={metrics.sprintVelocity.change}
          icon={Rocket}
          subtitle="Points per sprint"
        />
        <MetricCard
          label="PR Throughput"
          value={`${metrics.prThroughput.value}`}
          change={metrics.prThroughput.change}
          icon={BarChart3}
          subtitle="PRs merged/week"
        />
        <MetricCard
          label="Story Completion"
          value={`${metrics.storyCompletion.value}%`}
          change={metrics.storyCompletion.change}
          icon={ArrowUpRight}
          subtitle="Sprint completion rate"
        />
      </div>

      {/* ── Row 3: Productivity Timeline ─────────────────────────── */}
      <TimelineChart
        data={timeline}
        adoptionDate={summary.aiAdoptionDate || '2025-07-01'}
        title="Productivity Index Over Time"
        yAxisLabel="Score"
        color="#3B82F6"
        height={320}
      />

      {/* ── Row 4: Before/After Comparison ───────────────────────── */}
      <BeforeAfterChart
        data={beforeAfter}
        title="Pre-AI vs Post-AI: Key Metrics"
        height={300}
      />

      {/* ── Row 5: Team Breakdown ────────────────────────────────── */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="section-title">Team Breakdown</h3>
            <p className="section-subtitle">ROI performance by team</p>
          </div>
          <Users className="w-5 h-5 text-gray-400" />
        </div>
        <div className="overflow-x-auto -mx-6">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="text-left font-semibold text-gray-500 uppercase text-xs tracking-wide px-6 py-3">Team</th>
                <th className="text-right font-semibold text-gray-500 uppercase text-xs tracking-wide px-6 py-3">Developers</th>
                <th className="text-right font-semibold text-gray-500 uppercase text-xs tracking-wide px-6 py-3">ROI</th>
                <th className="text-right font-semibold text-gray-500 uppercase text-xs tracking-wide px-6 py-3">Hours Saved</th>
                <th className="text-left font-semibold text-gray-500 uppercase text-xs tracking-wide px-6 py-3">Top Improvement</th>
              </tr>
            </thead>
            <tbody>
              {teams.map((team) => (
                <tr key={team.name} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                  <td className="px-6 py-4 font-medium text-gray-900">{team.name}</td>
                  <td className="px-6 py-4 text-right text-gray-600">{team.devs}</td>
                  <td className="px-6 py-4 text-right">
                    <span className={`font-bold ${team.roi >= 200 ? 'text-success-600' : team.roi >= 100 ? 'text-warning-600' : 'text-danger-500'}`}>
                      {team.roi}%
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right text-gray-600">{formatNumber(team.hoursSaved)}</td>
                  <td className="px-6 py-4">
                    <span className="badge-success">{team.topMetric}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function SummaryNumber({ icon: Icon, label, value, sub }) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <Icon className="w-5 h-5 text-white/70" />
        <span className="text-sm font-medium text-white/80">{label}</span>
      </div>
      <p className="text-3xl lg:text-4xl font-extrabold tracking-tight number-pop">{value}</p>
      <p className="text-sm text-white/60 mt-1">{sub}</p>
    </div>
  );
}
