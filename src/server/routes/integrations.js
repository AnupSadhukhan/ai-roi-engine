/**
 * Integration routes — connect GitHub/Jira, sync data, check status.
 */

import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../models/database.js';
import { requireAuth } from '../middleware/auth.js';
import { GitHubService } from '../services/github.js';
import { JiraService } from '../services/jira.js';

const router = Router();

// All routes require authentication
router.use(requireAuth);

/**
 * POST /api/integrations/github/connect
 * Store a GitHub access token and verify it works.
 */
router.post('/github/connect', async (req, res) => {
  try {
    const { accessToken } = req.body;

    if (!accessToken) {
      return res.status(400).json({ error: 'accessToken is required' });
    }

    // Verify the token works
    const gh = new GitHubService(accessToken);
    let repos;
    try {
      repos = await gh.getRepositories();
    } catch (err) {
      return res.status(400).json({ error: 'Invalid GitHub token — could not authenticate' });
    }

    const db = getDb();
    const id = uuidv4();

    // Upsert — replace existing GitHub integration if one exists
    const existing = db.prepare(
      'SELECT id FROM integrations WHERE org_id = ? AND type = ?'
    ).get(req.orgId, 'github');

    if (existing) {
      db.prepare(
        `UPDATE integrations SET config = ?, status = 'active', connected_at = datetime('now')
         WHERE id = ?`
      ).run(JSON.stringify({ accessToken }), existing.id);

      return res.json({
        id: existing.id,
        type: 'github',
        status: 'active',
        repositoryCount: repos.length,
      });
    }

    db.prepare(
      'INSERT INTO integrations (id, org_id, type, config, status) VALUES (?, ?, ?, ?, ?)'
    ).run(id, req.orgId, 'github', JSON.stringify({ accessToken }), 'active');

    res.status(201).json({
      id,
      type: 'github',
      status: 'active',
      repositoryCount: repos.length,
    });
  } catch (err) {
    console.error('GitHub connect error:', err);
    res.status(500).json({ error: 'Failed to connect GitHub' });
  }
});

/**
 * POST /api/integrations/jira/connect
 * Store Jira credentials and verify they work.
 */
router.post('/jira/connect', async (req, res) => {
  try {
    const { domain, email, apiToken } = req.body;

    if (!domain || !email || !apiToken) {
      return res.status(400).json({ error: 'domain, email, and apiToken are required' });
    }

    // Verify credentials
    const jira = new JiraService(domain, email, apiToken);
    let projects;
    try {
      projects = await jira.getProjects();
    } catch (err) {
      return res.status(400).json({ error: 'Invalid Jira credentials — could not authenticate' });
    }

    const db = getDb();
    const id = uuidv4();

    const existing = db.prepare(
      'SELECT id FROM integrations WHERE org_id = ? AND type = ?'
    ).get(req.orgId, 'jira');

    const configData = JSON.stringify({ domain, email, apiToken });

    if (existing) {
      db.prepare(
        `UPDATE integrations SET config = ?, status = 'active', connected_at = datetime('now')
         WHERE id = ?`
      ).run(configData, existing.id);

      return res.json({
        id: existing.id,
        type: 'jira',
        status: 'active',
        projectCount: projects.length,
      });
    }

    db.prepare(
      'INSERT INTO integrations (id, org_id, type, config, status) VALUES (?, ?, ?, ?, ?)'
    ).run(id, req.orgId, 'jira', configData, 'active');

    res.status(201).json({
      id,
      type: 'jira',
      status: 'active',
      projectCount: projects.length,
    });
  } catch (err) {
    console.error('Jira connect error:', err);
    res.status(500).json({ error: 'Failed to connect Jira' });
  }
});

/**
 * GET /api/integrations
 * List all connected integrations for the org.
 */
router.get('/', (req, res) => {
  const db = getDb();
  const integrations = db.prepare(
    `SELECT id, type, status, last_sync_at, connected_at
     FROM integrations WHERE org_id = ?`
  ).all(req.orgId);

  res.json({ integrations });
});

/**
 * POST /api/integrations/:id/sync
 * Trigger a data sync for a specific integration.
 */
router.post('/:id/sync', async (req, res) => {
  try {
    const db = getDb();
    const integration = db.prepare(
      'SELECT * FROM integrations WHERE id = ? AND org_id = ?'
    ).get(req.params.id, req.orgId);

    if (!integration) {
      return res.status(404).json({ error: 'Integration not found' });
    }

    // Mark as syncing
    db.prepare("UPDATE integrations SET status = 'syncing' WHERE id = ?").run(integration.id);

    const configData = JSON.parse(integration.config);

    // Perform sync in background (in production, this would be a job queue)
    setImmediate(async () => {
      try {
        if (integration.type === 'github') {
          await syncGitHub(integration, configData, req.orgId);
        } else if (integration.type === 'jira') {
          await syncJira(integration, configData, req.orgId);
        }

        db.prepare(
          "UPDATE integrations SET status = 'active', last_sync_at = datetime('now') WHERE id = ?"
        ).run(integration.id);
      } catch (err) {
        console.error(`Sync error for ${integration.type}:`, err);
        db.prepare(
          "UPDATE integrations SET status = 'error' WHERE id = ?"
        ).run(integration.id);
      }
    });

    res.json({ message: 'Sync started', integrationId: integration.id });
  } catch (err) {
    console.error('Sync trigger error:', err);
    res.status(500).json({ error: 'Failed to start sync' });
  }
});

/**
 * GET /api/integrations/:id/status
 * Get the current status of an integration.
 */
router.get('/:id/status', (req, res) => {
  const db = getDb();
  const integration = db.prepare(
    'SELECT id, type, status, last_sync_at FROM integrations WHERE id = ? AND org_id = ?'
  ).get(req.params.id, req.orgId);

  if (!integration) {
    return res.status(404).json({ error: 'Integration not found' });
  }

  // Count metrics from this source
  const metricCount = db.prepare(
    'SELECT COUNT(*) as count FROM metrics_snapshots WHERE org_id = ? AND source = ?'
  ).get(req.orgId, integration.type);

  res.json({
    ...integration,
    metricsCollected: metricCount.count,
  });
});

// ─── Sync helpers ────────────────────────────────────────────────

async function syncGitHub(integration, configData, orgId) {
  const gh = new GitHubService(configData.accessToken);
  const repos = await gh.getRepositories();
  const db = getDb();

  // Get AI adoption date to split pre/post periods
  const aiTool = db.prepare(
    'SELECT adoption_date FROM ai_tools WHERE org_id = ? ORDER BY adoption_date ASC LIMIT 1'
  ).get(orgId);

  const adoptionDate = aiTool ? new Date(aiTool.adoption_date) : new Date();

  // Sync last 12 months of data, 1 month at a time
  const now = new Date();
  const twelveMonthsAgo = new Date(now);
  twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 12);

  for (const repo of repos.slice(0, 10)) {
    // Limit to top 10 repos
    let periodStart = new Date(twelveMonthsAgo);

    while (periodStart < now) {
      const periodEnd = new Date(periodStart);
      periodEnd.setMonth(periodEnd.getMonth() + 1);

      if (periodEnd > now) break;

      try {
        const metrics = await gh.getPullRequestMetrics(
          repo.owner,
          repo.name,
          periodStart.toISOString().split('T')[0],
          periodEnd.toISOString().split('T')[0]
        );

        const isAIPeriod = periodStart >= adoptionDate ? 1 : 0;
        const pStart = periodStart.toISOString().split('T')[0];
        const pEnd = periodEnd.toISOString().split('T')[0];

        // Store individual metric types
        const insert = db.prepare(
          `INSERT OR REPLACE INTO metrics_snapshots
           (id, org_id, source, metric_type, period_start, period_end, value, metadata, is_ai_period)
           VALUES (?, ?, 'github', ?, ?, ?, ?, ?, ?)`
        );

        if (metrics.totalMerged > 0) {
          insert.run(uuidv4(), orgId, 'pr_merge_time', pStart, pEnd, metrics.avgMergeTimeHours, '{}', isAIPeriod);
          insert.run(uuidv4(), orgId, 'pr_review_time', pStart, pEnd, metrics.avgFirstReviewTimeHours, '{}', isAIPeriod);
          insert.run(uuidv4(), orgId, 'pr_throughput', pStart, pEnd, metrics.prThroughputPerWeek, '{}', isAIPeriod);
          insert.run(uuidv4(), orgId, 'merge_success_rate', pStart, pEnd, metrics.mergeSuccessRate, '{}', isAIPeriod);
          insert.run(uuidv4(), orgId, 'commits_per_pr', pStart, pEnd, metrics.avgCommitsPerPR, '{}', isAIPeriod);
        }
      } catch (err) {
        console.warn(`GitHub sync error for ${repo.fullName} period ${periodStart.toISOString()}:`, err.message);
      }

      periodStart.setMonth(periodStart.getMonth() + 1);
    }
  }
}

async function syncJira(integration, configData, orgId) {
  const jira = new JiraService(configData.domain, configData.email, configData.apiToken);
  const projects = await jira.getProjects();
  const db = getDb();

  const aiTool = db.prepare(
    'SELECT adoption_date FROM ai_tools WHERE org_id = ? ORDER BY adoption_date ASC LIMIT 1'
  ).get(orgId);

  const adoptionDate = aiTool ? new Date(aiTool.adoption_date) : new Date();
  const now = new Date();
  const twelveMonthsAgo = new Date(now);
  twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 12);

  for (const project of projects.slice(0, 5)) {
    let periodStart = new Date(twelveMonthsAgo);

    while (periodStart < now) {
      const periodEnd = new Date(periodStart);
      periodEnd.setMonth(periodEnd.getMonth() + 1);

      if (periodEnd > now) break;

      try {
        const metrics = await jira.getTicketMetrics(
          project.key,
          periodStart.toISOString().split('T')[0],
          periodEnd.toISOString().split('T')[0]
        );

        const isAIPeriod = periodStart >= adoptionDate ? 1 : 0;
        const pStart = periodStart.toISOString().split('T')[0];
        const pEnd = periodEnd.toISOString().split('T')[0];

        const insert = db.prepare(
          `INSERT OR REPLACE INTO metrics_snapshots
           (id, org_id, source, metric_type, period_start, period_end, value, metadata, is_ai_period)
           VALUES (?, ?, 'jira', ?, ?, ?, ?, ?, ?)`
        );

        if (metrics.ticketsCompleted > 0) {
          insert.run(uuidv4(), orgId, 'ticket_resolution_time', pStart, pEnd, metrics.avgResolutionTimeDays, '{}', isAIPeriod);
          insert.run(uuidv4(), orgId, 'ticket_first_response', pStart, pEnd, metrics.avgFirstResponseTimeHours, '{}', isAIPeriod);
          insert.run(uuidv4(), orgId, 'tickets_completed', pStart, pEnd, metrics.ticketsCompleted, '{}', isAIPeriod);
          insert.run(uuidv4(), orgId, 'story_points_completed', pStart, pEnd, metrics.storyPointsCompleted, '{}', isAIPeriod);
        }
      } catch (err) {
        console.warn(`Jira sync error for ${project.key}:`, err.message);
      }

      periodStart.setMonth(periodStart.getMonth() + 1);
    }
  }
}

export default router;
