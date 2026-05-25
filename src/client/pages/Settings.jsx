import React, { useEffect, useState } from 'react';
import { useApi, addToast, getStoredUser } from '../hooks/useApi';
import {
  Building2,
  Link,
  Cpu,
  Users,
  DollarSign,
  Check,
  AlertCircle,
  Plus,
  Trash2,
  Save,
  Github,
} from 'lucide-react';

const DEMO_SETTINGS = {
  org: { name: 'Acme Corp', plan: 'Pro', createdAt: '2025-01-15' },
  integrations: [
    { id: 'github', name: 'GitHub', status: 'connected', connectedAt: '2025-01-15', repos: 12 },
    { id: 'jira', name: 'Jira', status: 'connected', connectedAt: '2025-01-16', projects: 4 },
  ],
  aiTools: [
    { id: 1, name: 'GitHub Copilot', costPerDev: 19, adoptionDate: '2025-03-01', devCount: 25 },
    { id: 2, name: 'Cursor Pro', costPerDev: 20, adoptionDate: '2025-05-01', devCount: 10 },
    { id: 3, name: 'ChatGPT Team', costPerDev: 25, adoptionDate: '2025-04-01', devCount: 6 },
  ],
  teams: [
    { id: 1, name: 'Platform', members: 12 },
    { id: 2, name: 'Frontend', members: 8 },
    { id: 3, name: 'Backend', members: 10 },
    { id: 4, name: 'DevOps', members: 5 },
  ],
  developerCost: { avgHourlyRate: 75, avgMonthlyHours: 160 },
};

export default function Settings() {
  const { get, put, post, loading } = useApi();
  const [settings, setSettings] = useState(DEMO_SETTINGS);
  const [newTool, setNewTool] = useState({ name: '', costPerDev: '', adoptionDate: '', devCount: '' });
  const [showAddTool, setShowAddTool] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await get('/api/settings');
        if (res) setSettings(res);
      } catch {}
    })();
  }, []);

  const handleSaveOrg = async () => {
    try {
      await put('/api/settings/org', { name: settings.org.name });
      addToast('Organization updated', 'success');
    } catch {}
  };

  const handleSaveCost = async () => {
    try {
      await put('/api/settings/developer-cost', settings.developerCost);
      addToast('Developer cost settings updated', 'success');
    } catch {}
  };

  const handleAddTool = async () => {
    if (!newTool.name) return;
    const tool = {
      ...newTool,
      id: Date.now(),
      costPerDev: Number(newTool.costPerDev) || 0,
      devCount: Number(newTool.devCount) || 0,
    };
    setSettings((s) => ({ ...s, aiTools: [...s.aiTools, tool] }));
    setNewTool({ name: '', costPerDev: '', adoptionDate: '', devCount: '' });
    setShowAddTool(false);
    try {
      await post('/api/settings/ai-tools', tool);
      addToast(`${tool.name} added`, 'success');
    } catch {}
  };

  const handleRemoveTool = (id) => {
    setSettings((s) => ({
      ...s,
      aiTools: s.aiTools.filter((t) => t.id !== id),
    }));
  };

  return (
    <div className="p-6 lg:p-8 max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-sm text-gray-500 mt-0.5">Manage your organization, integrations, and AI tools</p>
      </div>

      {/* Organization */}
      <Section icon={Building2} title="Organization" subtitle="Your company information">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Organization Name</label>
            <input
              type="text"
              value={settings.org.name}
              onChange={(e) => setSettings((s) => ({ ...s, org: { ...s.org, name: e.target.value } }))}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Plan</label>
            <input type="text" value={settings.org.plan} disabled className="input-field bg-gray-50" />
          </div>
        </div>
        <button onClick={handleSaveOrg} className="btn-primary mt-4">
          <Save className="w-4 h-4 mr-2" /> Save Changes
        </button>
      </Section>

      {/* Integrations */}
      <Section icon={Link} title="Connected Integrations" subtitle="Data sources for metrics">
        <div className="space-y-3">
          {settings.integrations.map((intg) => (
            <div key={intg.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                  intg.id === 'github' ? 'bg-gray-900' : 'bg-blue-600'
                }`}>
                  {intg.id === 'github' ? (
                    <Github className="w-5 h-5 text-white" />
                  ) : (
                    <span className="text-white font-bold text-sm">J</span>
                  )}
                </div>
                <div>
                  <p className="font-medium text-gray-900">{intg.name}</p>
                  <p className="text-xs text-gray-500">
                    Connected {intg.connectedAt}
                    {intg.repos && ` | ${intg.repos} repos`}
                    {intg.projects && ` | ${intg.projects} projects`}
                  </p>
                </div>
              </div>
              <StatusBadge status={intg.status} />
            </div>
          ))}
        </div>
      </Section>

      {/* AI Tools */}
      <Section icon={Cpu} title="AI Tools" subtitle="Manage your AI tools and their costs">
        <div className="space-y-3">
          {settings.aiTools.map((tool) => (
            <div key={tool.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
              <div>
                <p className="font-medium text-gray-900">{tool.name}</p>
                <p className="text-xs text-gray-500">
                  ${tool.costPerDev}/dev/mo | {tool.devCount} devs | Adopted {tool.adoptionDate}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-gray-700">
                  ${(tool.costPerDev * tool.devCount).toLocaleString()}/mo
                </span>
                <button onClick={() => handleRemoveTool(tool.id)} className="text-gray-400 hover:text-danger-500 p-1">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}

          {showAddTool ? (
            <div className="p-4 bg-brand-50 rounded-xl border border-brand-100 space-y-3">
              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  placeholder="Tool name"
                  value={newTool.name}
                  onChange={(e) => setNewTool((t) => ({ ...t, name: e.target.value }))}
                  className="input-field text-sm"
                />
                <input
                  placeholder="Cost per dev/month ($)"
                  type="number"
                  value={newTool.costPerDev}
                  onChange={(e) => setNewTool((t) => ({ ...t, costPerDev: e.target.value }))}
                  className="input-field text-sm"
                />
                <input
                  placeholder="Adoption date"
                  type="date"
                  value={newTool.adoptionDate}
                  onChange={(e) => setNewTool((t) => ({ ...t, adoptionDate: e.target.value }))}
                  className="input-field text-sm"
                />
                <input
                  placeholder="Number of developers"
                  type="number"
                  value={newTool.devCount}
                  onChange={(e) => setNewTool((t) => ({ ...t, devCount: e.target.value }))}
                  className="input-field text-sm"
                />
              </div>
              <div className="flex gap-2">
                <button onClick={handleAddTool} className="btn-primary text-sm">Add Tool</button>
                <button onClick={() => setShowAddTool(false)} className="btn-secondary text-sm">Cancel</button>
              </div>
            </div>
          ) : (
            <button onClick={() => setShowAddTool(true)} className="btn-secondary text-sm w-full">
              <Plus className="w-4 h-4 mr-2" /> Add AI Tool
            </button>
          )}
        </div>
      </Section>

      {/* Teams */}
      <Section icon={Users} title="Teams" subtitle="Engineering team structure">
        <div className="grid sm:grid-cols-2 gap-3">
          {settings.teams.map((team) => (
            <div key={team.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <span className="font-medium text-gray-900">{team.name}</span>
              <span className="text-sm text-gray-500">{team.members} members</span>
            </div>
          ))}
        </div>
      </Section>

      {/* Developer cost */}
      <Section icon={DollarSign} title="Developer Cost Settings" subtitle="Used for ROI calculations">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Avg Hourly Rate ($)</label>
            <input
              type="number"
              value={settings.developerCost.avgHourlyRate}
              onChange={(e) =>
                setSettings((s) => ({
                  ...s,
                  developerCost: { ...s.developerCost, avgHourlyRate: Number(e.target.value) },
                }))
              }
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Avg Monthly Hours</label>
            <input
              type="number"
              value={settings.developerCost.avgMonthlyHours}
              onChange={(e) =>
                setSettings((s) => ({
                  ...s,
                  developerCost: { ...s.developerCost, avgMonthlyHours: Number(e.target.value) },
                }))
              }
              className="input-field"
            />
          </div>
        </div>
        <button onClick={handleSaveCost} className="btn-primary mt-4">
          <Save className="w-4 h-4 mr-2" /> Save Cost Settings
        </button>
      </Section>
    </div>
  );
}

function Section({ icon: Icon, title, subtitle, children }) {
  return (
    <div className="card">
      <div className="flex items-center gap-3 mb-5">
        <div className="w-9 h-9 rounded-lg bg-brand-50 flex items-center justify-center">
          <Icon className="w-5 h-5 text-brand-600" />
        </div>
        <div>
          <h2 className="section-title">{title}</h2>
          {subtitle && <p className="section-subtitle">{subtitle}</p>}
        </div>
      </div>
      {children}
    </div>
  );
}

function StatusBadge({ status }) {
  if (status === 'connected') {
    return (
      <span className="badge-success flex items-center gap-1">
        <Check className="w-3 h-3" /> Connected
      </span>
    );
  }
  return (
    <span className="badge-warning flex items-center gap-1">
      <AlertCircle className="w-3 h-3" /> Disconnected
    </span>
  );
}
