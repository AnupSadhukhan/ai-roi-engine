import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApi, addToast } from '../hooks/useApi';
import {
  BarChart3,
  Building2,
  Github,
  CheckSquare,
  Cpu,
  Users,
  Rocket,
  ChevronRight,
  ChevronLeft,
  SkipForward,
  Check,
  Plus,
  Trash2,
  AlertCircle,
} from 'lucide-react';

const STEPS = [
  { id: 'welcome', label: 'Welcome', icon: Rocket },
  { id: 'github', label: 'GitHub', icon: Github },
  { id: 'jira', label: 'Jira', icon: CheckSquare },
  { id: 'aitools', label: 'AI Tools', icon: Cpu },
  { id: 'teams', label: 'Teams', icon: Users },
  { id: 'review', label: 'Review', icon: Check },
];

export default function Setup() {
  const [step, setStep] = useState(0);
  const [config, setConfig] = useState({
    companyName: '',
    github: { token: '', org: '' },
    jira: { domain: '', email: '', token: '' },
    aiTools: [{ name: 'GitHub Copilot', costPerDev: 19, adoptionDate: '', devCount: '' }],
    teams: [{ name: '' }],
  });
  const { post, loading } = useApi();
  const navigate = useNavigate();

  const update = (section, field, value) => {
    setConfig((c) => ({
      ...c,
      [section]: typeof c[section] === 'object' && !Array.isArray(c[section])
        ? { ...c[section], [field]: value }
        : value,
    }));
  };

  const canProceed = () => {
    switch (STEPS[step].id) {
      case 'welcome': return config.companyName.trim().length > 0;
      default: return true; // All other steps are optional (skip-able)
    }
  };

  const handleFinish = async () => {
    try {
      await post('/api/setup', config);
      addToast('Setup complete! Analyzing your data...', 'success');
      navigate('/');
    } catch {
      addToast('Setup saved locally. You can complete integration later in Settings.', 'info');
      navigate('/');
    }
  };

  const next = () => {
    if (step < STEPS.length - 1) setStep(step + 1);
    else handleFinish();
  };
  const prev = () => { if (step > 0) setStep(step - 1); };
  const skip = () => next();

  const progress = ((step + 1) / STEPS.length) * 100;

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-brand-500 rounded-lg flex items-center justify-center">
              <BarChart3 className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-gray-900">AI ROI Engine Setup</span>
          </div>
          <span className="text-sm text-gray-500">Step {step + 1} of {STEPS.length}</span>
        </div>
      </header>

      {/* Progress bar */}
      <div className="bg-gray-200 h-1">
        <div
          className="h-full bg-brand-500 transition-all duration-500"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Step indicators */}
      <div className="bg-white border-b border-gray-100 px-6 py-3">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          {STEPS.map((s, i) => (
            <button
              key={s.id}
              onClick={() => i <= step && setStep(i)}
              className={`flex items-center gap-1.5 text-xs font-medium transition-colors ${
                i === step
                  ? 'text-brand-600'
                  : i < step
                  ? 'text-success-600 cursor-pointer'
                  : 'text-gray-400'
              }`}
            >
              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold ${
                i === step
                  ? 'bg-brand-500 text-white'
                  : i < step
                  ? 'bg-success-500 text-white'
                  : 'bg-gray-200 text-gray-500'
              }`}>
                {i < step ? <Check className="w-3 h-3" /> : i + 1}
              </div>
              <span className="hidden sm:inline">{s.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 flex items-start justify-center p-6 pt-10">
        <div className="w-full max-w-2xl animate-fade-in">
          {STEPS[step].id === 'welcome' && (
            <StepWelcome config={config} update={update} />
          )}
          {STEPS[step].id === 'github' && (
            <StepGitHub config={config} update={update} />
          )}
          {STEPS[step].id === 'jira' && (
            <StepJira config={config} update={update} />
          )}
          {STEPS[step].id === 'aitools' && (
            <StepAITools config={config} setConfig={setConfig} />
          )}
          {STEPS[step].id === 'teams' && (
            <StepTeams config={config} setConfig={setConfig} />
          )}
          {STEPS[step].id === 'review' && (
            <StepReview config={config} />
          )}
        </div>
      </div>

      {/* Navigation footer */}
      <div className="bg-white border-t border-gray-200 px-6 py-4">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <button
            onClick={prev}
            disabled={step === 0}
            className="btn-secondary disabled:opacity-30"
          >
            <ChevronLeft className="w-4 h-4 mr-1" /> Back
          </button>
          <div className="flex gap-3">
            {step > 0 && step < STEPS.length - 1 && (
              <button onClick={skip} className="text-sm text-gray-500 hover:text-gray-700 flex items-center gap-1">
                <SkipForward className="w-4 h-4" /> Skip
              </button>
            )}
            <button
              onClick={next}
              disabled={!canProceed() || loading}
              className="btn-primary"
            >
              {step === STEPS.length - 1 ? (
                <>
                  {loading ? 'Setting up...' : 'Start Analysis'}
                  <Rocket className="w-4 h-4 ml-1" />
                </>
              ) : (
                <>
                  Continue <ChevronRight className="w-4 h-4 ml-1" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function StepWelcome({ config, update }) {
  return (
    <div className="text-center">
      <div className="w-16 h-16 bg-brand-100 rounded-2xl flex items-center justify-center mx-auto mb-6">
        <Rocket className="w-8 h-8 text-brand-600" />
      </div>
      <h2 className="text-2xl font-bold text-gray-900 mb-2">Welcome to AI ROI Engine</h2>
      <p className="text-gray-500 mb-8 max-w-md mx-auto">
        We'll connect your tools and start measuring the real dollar impact of your AI investments in just a few minutes.
      </p>
      <div className="max-w-sm mx-auto">
        <label className="block text-sm font-medium text-gray-700 mb-1 text-left">Company Name</label>
        <input
          type="text"
          value={config.companyName}
          onChange={(e) => update('companyName', null, e.target.value)}
          placeholder="e.g., Acme Corp"
          className="input-field text-center text-lg"
          autoFocus
        />
      </div>
    </div>
  );
}

function StepGitHub({ config, update }) {
  return (
    <div>
      <IntegrationHeader
        icon={Github}
        iconBg="bg-gray-900"
        title="Connect GitHub"
        description="We'll analyze PR merge times, review latency, code throughput, and developer productivity."
      />
      <div className="space-y-4 mt-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">GitHub Organization</label>
          <input
            type="text"
            value={config.github.org}
            onChange={(e) => update('github', 'org', e.target.value)}
            placeholder="e.g., acme-corp"
            className="input-field"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Personal Access Token</label>
          <input
            type="password"
            value={config.github.token}
            onChange={(e) => update('github', 'token', e.target.value)}
            placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
            className="input-field font-mono"
          />
          <p className="text-xs text-gray-400 mt-1">
            Needs repo, read:org scopes. We only read data, never write.
          </p>
        </div>
      </div>
    </div>
  );
}

function StepJira({ config, update }) {
  return (
    <div>
      <IntegrationHeader
        icon={CheckSquare}
        iconBg="bg-blue-600"
        title="Connect Jira"
        description="We'll track ticket resolution times, sprint velocity, cycle time, and story completion rates."
      />
      <div className="space-y-4 mt-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Jira Domain</label>
          <input
            type="text"
            value={config.jira.domain}
            onChange={(e) => update('jira', 'domain', e.target.value)}
            placeholder="your-org.atlassian.net"
            className="input-field"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
          <input
            type="email"
            value={config.jira.email}
            onChange={(e) => update('jira', 'email', e.target.value)}
            placeholder="you@company.com"
            className="input-field"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">API Token</label>
          <input
            type="password"
            value={config.jira.token}
            onChange={(e) => update('jira', 'token', e.target.value)}
            placeholder="Your Jira API token"
            className="input-field font-mono"
          />
          <p className="text-xs text-gray-400 mt-1">
            Create one at id.atlassian.com/manage-profile/security/api-tokens
          </p>
        </div>
      </div>
    </div>
  );
}

function StepAITools({ config, setConfig }) {
  const addTool = () => {
    setConfig((c) => ({
      ...c,
      aiTools: [...c.aiTools, { name: '', costPerDev: '', adoptionDate: '', devCount: '' }],
    }));
  };

  const updateTool = (idx, field, value) => {
    setConfig((c) => ({
      ...c,
      aiTools: c.aiTools.map((t, i) => (i === idx ? { ...t, [field]: value } : t)),
    }));
  };

  const removeTool = (idx) => {
    setConfig((c) => ({ ...c, aiTools: c.aiTools.filter((_, i) => i !== idx) }));
  };

  return (
    <div>
      <IntegrationHeader
        icon={Cpu}
        iconBg="bg-purple-600"
        title="AI Tools Configuration"
        description="Tell us which AI tools your team uses, when you adopted them, and the cost per developer."
      />
      <div className="space-y-4 mt-6">
        {config.aiTools.map((tool, idx) => (
          <div key={idx} className="p-4 bg-gray-50 rounded-xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-gray-700">Tool {idx + 1}</span>
              {config.aiTools.length > 1 && (
                <button onClick={() => removeTool(idx)} className="text-gray-400 hover:text-danger-500">
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                placeholder="Tool name (e.g., GitHub Copilot)"
                value={tool.name}
                onChange={(e) => updateTool(idx, 'name', e.target.value)}
                className="input-field text-sm"
              />
              <input
                placeholder="Cost per dev/month ($)"
                type="number"
                value={tool.costPerDev}
                onChange={(e) => updateTool(idx, 'costPerDev', e.target.value)}
                className="input-field text-sm"
              />
              <input
                placeholder="Adoption date"
                type="date"
                value={tool.adoptionDate}
                onChange={(e) => updateTool(idx, 'adoptionDate', e.target.value)}
                className="input-field text-sm"
              />
              <input
                placeholder="Number of developers"
                type="number"
                value={tool.devCount}
                onChange={(e) => updateTool(idx, 'devCount', e.target.value)}
                className="input-field text-sm"
              />
            </div>
          </div>
        ))}
        <button onClick={addTool} className="btn-secondary text-sm w-full">
          <Plus className="w-4 h-4 mr-2" /> Add Another Tool
        </button>
      </div>
    </div>
  );
}

function StepTeams({ config, setConfig }) {
  const addTeam = () => {
    setConfig((c) => ({ ...c, teams: [...c.teams, { name: '' }] }));
  };

  const updateTeam = (idx, value) => {
    setConfig((c) => ({
      ...c,
      teams: c.teams.map((t, i) => (i === idx ? { name: value } : t)),
    }));
  };

  const removeTeam = (idx) => {
    setConfig((c) => ({ ...c, teams: c.teams.filter((_, i) => i !== idx) }));
  };

  return (
    <div>
      <IntegrationHeader
        icon={Users}
        iconBg="bg-teal-600"
        title="Configure Teams"
        description="Add your engineering teams so we can break down ROI by team."
      />
      <div className="space-y-3 mt-6">
        {config.teams.map((team, idx) => (
          <div key={idx} className="flex items-center gap-3">
            <input
              placeholder={`Team name (e.g., ${['Platform', 'Frontend', 'Backend', 'DevOps'][idx] || 'Team ' + (idx + 1)})`}
              value={team.name}
              onChange={(e) => updateTeam(idx, e.target.value)}
              className="input-field flex-1"
            />
            {config.teams.length > 1 && (
              <button onClick={() => removeTeam(idx)} className="text-gray-400 hover:text-danger-500 p-2">
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        ))}
        <button onClick={addTeam} className="btn-secondary text-sm w-full">
          <Plus className="w-4 h-4 mr-2" /> Add Team
        </button>
      </div>
    </div>
  );
}

function StepReview({ config }) {
  const sections = [
    { label: 'Company', value: config.companyName || 'Not set', ok: !!config.companyName },
    { label: 'GitHub', value: config.github.token ? `${config.github.org} (connected)` : 'Not connected', ok: !!config.github.token },
    { label: 'Jira', value: config.jira.token ? `${config.jira.domain} (connected)` : 'Not connected', ok: !!config.jira.token },
    { label: 'AI Tools', value: config.aiTools.filter((t) => t.name).map((t) => t.name).join(', ') || 'None', ok: config.aiTools.some((t) => t.name) },
    { label: 'Teams', value: config.teams.filter((t) => t.name).map((t) => t.name).join(', ') || 'None', ok: config.teams.some((t) => t.name) },
  ];

  return (
    <div className="text-center">
      <div className="w-16 h-16 bg-success-100 rounded-2xl flex items-center justify-center mx-auto mb-6">
        <Check className="w-8 h-8 text-success-600" />
      </div>
      <h2 className="text-2xl font-bold text-gray-900 mb-2">Ready to Go</h2>
      <p className="text-gray-500 mb-8">Review your configuration before we start analyzing.</p>

      <div className="text-left space-y-3 max-w-md mx-auto">
        {sections.map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
            {s.ok ? (
              <Check className="w-5 h-5 text-success-500 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-warning-500 flex-shrink-0" />
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900">{s.label}</p>
              <p className="text-xs text-gray-500 truncate">{s.value}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function IntegrationHeader({ icon: Icon, iconBg, title, description }) {
  return (
    <div className="flex items-start gap-4">
      <div className={`w-12 h-12 ${iconBg} rounded-xl flex items-center justify-center flex-shrink-0`}>
        <Icon className="w-6 h-6 text-white" />
      </div>
      <div>
        <h2 className="text-xl font-bold text-gray-900">{title}</h2>
        <p className="text-sm text-gray-500 mt-1">{description}</p>
      </div>
    </div>
  );
}
