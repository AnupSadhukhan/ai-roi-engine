/**
 * Default configuration for the AI ROI Attribution Engine.
 * Values can be overridden via environment variables or org-level settings.
 */

const config = {
  server: {
    port: parseInt(process.env.PORT, 10) || 3001,
    env: process.env.NODE_ENV || 'development',
  },

  auth: {
    jwtSecret: process.env.JWT_SECRET || 'change-me-in-production',
    jwtExpiresIn: '7d',
    saltRounds: 12,
  },

  database: {
    path: process.env.DB_PATH || './data/roi-engine.db',
  },

  // Default assumptions for ROI calculations — orgs can override per-settings
  roi: {
    defaultDevHourlyCost: parseFloat(process.env.DEFAULT_DEV_HOURLY_COST) || 75,
    defaultDevAnnualSalary: 156_000, // used if hourly not set
    workingHoursPerDay: 8,
    workingDaysPerMonth: 21,
    workingDaysPerYear: 252,
    // Conservative multiplier for indirect productivity gains (meetings saved, context switching, etc.)
    indirectGainMultiplier: 1.15,
  },

  github: {
    clientId: process.env.GITHUB_CLIENT_ID || '',
    clientSecret: process.env.GITHUB_CLIENT_SECRET || '',
    apiBaseUrl: 'https://api.github.com',
    perPage: 100,
    maxPagesPerRequest: 10,
  },

  jira: {
    apiVersion: '3',
    maxResults: 100,
  },

  sync: {
    // How often to auto-sync metrics (cron expression — every 6 hours)
    cronSchedule: '0 */6 * * *',
    // How far back to look on initial sync (days)
    initialLookbackDays: 365,
    // How far back to look on incremental sync (days)
    incrementalLookbackDays: 30,
  },

  metrics: {
    // Metric types tracked by the engine
    types: {
      PR_MERGE_TIME: 'pr_merge_time',
      PR_REVIEW_TIME: 'pr_review_time',
      PR_THROUGHPUT: 'pr_throughput',
      FIRST_REVIEW_TIME: 'first_review_time',
      COMMITS_PER_PR: 'commits_per_pr',
      MERGE_SUCCESS_RATE: 'merge_success_rate',
      TICKET_RESOLUTION_TIME: 'ticket_resolution_time',
      TICKET_FIRST_RESPONSE: 'ticket_first_response',
      TICKETS_COMPLETED: 'tickets_completed',
      STORY_POINTS_COMPLETED: 'story_points_completed',
      SPRINT_VELOCITY: 'sprint_velocity',
      CYCLE_TIME: 'cycle_time',
      DEPLOYMENT_FREQUENCY: 'deployment_frequency',
      CODE_CHURN_RATE: 'code_churn_rate',
    },
    // Aggregation periods
    periods: ['daily', 'weekly', 'biweekly', 'monthly', 'quarterly'],
  },

  benchmarks: {
    industries: [
      'Software / SaaS',
      'Fintech',
      'Healthcare Tech',
      'E-commerce',
      'Enterprise',
      'Startup (Seed-A)',
      'Startup (B+)',
    ],
    companySizes: ['1-50', '51-200', '201-1000', '1001-5000', '5000+'],
  },

  export: {
    // Supported export formats
    formats: ['json', 'csv', 'pdf'],
  },
};

export default config;
