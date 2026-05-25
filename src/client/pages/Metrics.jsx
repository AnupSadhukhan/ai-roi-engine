import React, { useEffect, useState } from 'react';
import { useApi } from '../hooks/useApi';
import TimelineChart from '../components/TimelineChart';
import { formatDuration, formatNumber, formatPercent, formatDate } from '../utils/formatters';
import {
  GitPullRequest,
  GitMerge,
  Eye,
  CheckSquare,
  Timer,
  Activity,
  Users,
  Calendar,
  Filter,
} from 'lucide-react';

// Demo data generators
function genTimeline(base, variance, months, adoptionIdx) {
  return Array.from({ length: months }, (_, i) => {
    const isPost = i >= adoptionIdx;
    const v = isPost ? base * 0.65 + Math.random() * variance : base + Math.random() * variance;
    return { date: new Date(2025, i, 1).toISOString().slice(0, 10), value: +v.toFixed(1) };
  });
}

const DEMO = {
  github: {
    prMergeTimeline: genTimeline(7, 2, 18, 6),
    reviewTimeline: genTimeline(4, 1.5, 18, 6),
    prVolume: genTimeline(80, 20, 18, 6).map((d) => ({ ...d, value: +(120 + Math.random() * 30).toFixed(0) })),
    developers: [
      { name: 'Sarah Chen', prs: 48, avgMerge: 3.1, reviews: 62, linesChanged: 12400 },
      { name: 'James Miller', prs: 42, avgMerge: 3.8, reviews: 55, linesChanged: 9800 },
      { name: 'Priya Patel', prs: 39, avgMerge: 4.2, reviews: 71, linesChanged: 8200 },
      { name: 'Alex Kim', prs: 37, avgMerge: 3.5, reviews: 48, linesChanged: 11200 },
      { name: 'Maria Garcia', prs: 35, avgMerge: 4.0, reviews: 44, linesChanged: 7600 },
    ],
  },
  jira: {
    resolutionTimeline: genTimeline(5, 2, 18, 6),
    velocityTimeline: Array.from({ length: 18 }, (_, i) => ({
      date: new Date(2025, i, 1).toISOString().slice(0, 10),
      value: +(i >= 6 ? 45 + i * 0.5 + Math.random() * 5 : 35 + Math.random() * 5).toFixed(0),
    })),
    cycleTime: [
      { range: '< 1 day', count: 42, pct: 28 },
      { range: '1-3 days', count: 56, pct: 37 },
      { range: '3-7 days', count: 35, pct: 23 },
      { range: '1-2 weeks', count: 12, pct: 8 },
      { range: '> 2 weeks', count: 5, pct: 4 },
    ],
    sprints: [
      { name: 'Sprint 24', velocity: 48, committed: 52, completed: 48, completion: 92 },
      { name: 'Sprint 23', velocity: 46, committed: 50, completed: 46, completion: 92 },
      { name: 'Sprint 22', velocity: 44, committed: 48, completed: 44, completion: 92 },
      { name: 'Sprint 21', velocity: 42, committed: 46, completed: 40, completion: 87 },
      { name: 'Sprint 20', velocity: 39, committed: 44, completed: 38, completion: 86 },
    ],
  },
};

export default function Metrics() {
  const [tab, setTab] = useState('github');
  const [dateRange, setDateRange] = useState('6m');
  const { get } = useApi();
  const [data, setData] = useState(DEMO);

  useEffect(() => {
    (async () => {
      try {
        const res = await get(`/api/metrics/detailed?range=${dateRange}`);
        if (res) setData(res);
      } catch {}
    })();
  }, [dateRange]);

  const tabs = [
    { id: 'github', label: 'GitHub', icon: GitPullRequest },
    { id: 'jira', label: 'Jira', icon: CheckSquare },
  ];

  return (
    <div className="p-6 lg:p-8 max-w-[1440px] mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Detailed Metrics</h1>
          <p className="text-sm text-gray-500 mt-0.5">Granular productivity data from your integrations</p>
        </div>
        <div className="flex items-center gap-3">
          <Filter className="w-4 h-4 text-gray-400" />
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="input-field w-auto text-sm"
          >
            <option value="3m">Last 3 months</option>
            <option value="6m">Last 6 months</option>
            <option value="12m">Last 12 months</option>
            <option value="all">All time</option>
          </select>
        </div>
      </div>

      {/* Tab navigation */}
      <div className="flex gap-1 bg-gray-100 rounded-lg p-1 w-fit">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              tab === t.id
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <t.icon className="w-4 h-4" />
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {tab === 'github' && <GitHubTab data={data.github} />}
      {tab === 'jira' && <JiraTab data={data.jira} />}
    </div>
  );
}

function GitHubTab({ data }) {
  return (
    <div className="space-y-6">
      {/* PR metrics charts */}
      <div className="grid lg:grid-cols-2 gap-6">
        <TimelineChart
          data={data.prMergeTimeline}
          adoptionDate="2025-07-01"
          title="PR Merge Time"
          yAxisLabel="Hours"
          color="#3B82F6"
          height={260}
        />
        <TimelineChart
          data={data.reviewTimeline}
          adoptionDate="2025-07-01"
          title="Code Review Time"
          yAxisLabel="Hours"
          color="#8B5CF6"
          height={260}
        />
      </div>

      {/* Developer leaderboard */}
      <div className="card">
        <div className="flex items-center gap-2 mb-4">
          <Users className="w-5 h-5 text-gray-400" />
          <h3 className="section-title">Developer Leaderboard</h3>
        </div>
        <div className="overflow-x-auto -mx-6">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="text-left font-semibold text-gray-500 uppercase text-xs tracking-wide px-6 py-3">Developer</th>
                <th className="text-right font-semibold text-gray-500 uppercase text-xs tracking-wide px-6 py-3">PRs Merged</th>
                <th className="text-right font-semibold text-gray-500 uppercase text-xs tracking-wide px-6 py-3">Avg Merge Time</th>
                <th className="text-right font-semibold text-gray-500 uppercase text-xs tracking-wide px-6 py-3">Reviews Done</th>
                <th className="text-right font-semibold text-gray-500 uppercase text-xs tracking-wide px-6 py-3">Lines Changed</th>
              </tr>
            </thead>
            <tbody>
              {data.developers.map((dev, i) => (
                <tr key={dev.name} className="border-b border-gray-50 hover:bg-gray-50/50">
                  <td className="px-6 py-3">
                    <div className="flex items-center gap-3">
                      <span className="w-6 h-6 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-xs font-bold">
                        {i + 1}
                      </span>
                      <span className="font-medium text-gray-900">{dev.name}</span>
                    </div>
                  </td>
                  <td className="px-6 py-3 text-right font-mono text-gray-700">{dev.prs}</td>
                  <td className="px-6 py-3 text-right font-mono text-gray-700">{formatDuration(dev.avgMerge)}</td>
                  <td className="px-6 py-3 text-right font-mono text-gray-700">{dev.reviews}</td>
                  <td className="px-6 py-3 text-right font-mono text-gray-700">{formatNumber(dev.linesChanged)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function JiraTab({ data }) {
  return (
    <div className="space-y-6">
      {/* Ticket and sprint charts */}
      <div className="grid lg:grid-cols-2 gap-6">
        <TimelineChart
          data={data.resolutionTimeline}
          adoptionDate="2025-07-01"
          title="Ticket Resolution Time"
          yAxisLabel="Days"
          color="#F59E0B"
          height={260}
        />
        <TimelineChart
          data={data.velocityTimeline}
          adoptionDate="2025-07-01"
          title="Sprint Velocity"
          yAxisLabel="Points"
          color="#10B981"
          height={260}
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Cycle time distribution */}
        <div className="card">
          <h3 className="section-title mb-4">Cycle Time Distribution</h3>
          <div className="space-y-3">
            {data.cycleTime.map((ct) => (
              <div key={ct.range} className="flex items-center gap-3">
                <span className="w-24 text-sm text-gray-600 text-right flex-shrink-0">{ct.range}</span>
                <div className="flex-1 bg-gray-100 rounded-full h-6 overflow-hidden">
                  <div
                    className="h-full bg-brand-500 rounded-full flex items-center justify-end pr-2 transition-all duration-500"
                    style={{ width: `${ct.pct}%` }}
                  >
                    {ct.pct > 10 && (
                      <span className="text-xs text-white font-medium">{ct.count}</span>
                    )}
                  </div>
                </div>
                <span className="text-sm font-medium text-gray-500 w-10 text-right">{ct.pct}%</span>
              </div>
            ))}
          </div>
        </div>

        {/* Sprint table */}
        <div className="card">
          <h3 className="section-title mb-4">Recent Sprints</h3>
          <div className="space-y-3">
            {data.sprints.map((s) => (
              <div key={s.name} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
                <div>
                  <p className="text-sm font-medium text-gray-900">{s.name}</p>
                  <p className="text-xs text-gray-500">{s.completed}/{s.committed} stories</p>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-sm font-bold text-gray-900">{s.velocity} pts</p>
                  </div>
                  <span
                    className={`badge ${
                      s.completion >= 90
                        ? 'badge-success'
                        : s.completion >= 75
                        ? 'badge-warning'
                        : 'badge-danger'
                    }`}
                  >
                    {s.completion}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
