/**
 * Metrics routes — dashboard overview, source-specific metrics, timeline data.
 */

import { Router } from 'express';
import { getDb } from '../models/database.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

/**
 * GET /api/metrics/overview
 * Dashboard overview — pre vs post AI comparison for all key metrics.
 */
router.get('/overview', (req, res) => {
  try {
    const db = getDb();

    // Get average values for each metric type, split by pre/post AI
    const preMetrics = db.prepare(`
      SELECT metric_type, AVG(value) as avg_value, COUNT(*) as data_points
      FROM metrics_snapshots
      WHERE org_id = ? AND is_ai_period = 0
      GROUP BY metric_type
    `).all(req.orgId);

    const postMetrics = db.prepare(`
      SELECT metric_type, AVG(value) as avg_value, COUNT(*) as data_points
      FROM metrics_snapshots
      WHERE org_id = ? AND is_ai_period = 1
      GROUP BY metric_type
    `).all(req.orgId);

    // Build comparison map
    const preMap = new Map(preMetrics.map((m) => [m.metric_type, m]));
    const postMap = new Map(postMetrics.map((m) => [m.metric_type, m]));
    const allTypes = new Set([...preMap.keys(), ...postMap.keys()]);

    const comparisons = [];
    for (const type of allTypes) {
      const pre = preMap.get(type);
      const post = postMap.get(type);

      const preAvg = pre ? Math.round(pre.avg_value * 100) / 100 : null;
      const postAvg = post ? Math.round(post.avg_value * 100) / 100 : null;

      let percentChange = null;
      if (preAvg && postAvg && preAvg !== 0) {
        percentChange = Math.round(((postAvg - preAvg) / preAvg) * 10000) / 100;
      }

      comparisons.push({
        metricType: type,
        preAI: preAvg,
        postAI: postAvg,
        percentChange,
        preDataPoints: pre?.data_points || 0,
        postDataPoints: post?.data_points || 0,
      });
    }

    // Get adoption info
    const aiTool = db.prepare(
      'SELECT adoption_date FROM ai_tools WHERE org_id = ? ORDER BY adoption_date ASC LIMIT 1'
    ).get(req.orgId);

    res.json({
      adoptionDate: aiTool?.adoption_date || null,
      comparisons,
      totalPreDataPoints: preMetrics.reduce((s, m) => s + m.data_points, 0),
      totalPostDataPoints: postMetrics.reduce((s, m) => s + m.data_points, 0),
    });
  } catch (err) {
    console.error('Metrics overview error:', err);
    res.status(500).json({ error: 'Failed to fetch metrics overview' });
  }
});

/**
 * GET /api/metrics/github
 * GitHub-specific metrics with full detail.
 */
router.get('/github', (req, res) => {
  try {
    const db = getDb();
    const { period } = req.query; // 'pre' | 'post' | 'all'

    let whereClause = "source = 'github' AND org_id = ?";
    const params = [req.orgId];

    if (period === 'pre') {
      whereClause += ' AND is_ai_period = 0';
    } else if (period === 'post') {
      whereClause += ' AND is_ai_period = 1';
    }

    const metrics = db.prepare(`
      SELECT metric_type, AVG(value) as avg_value,
             MIN(value) as min_value, MAX(value) as max_value,
             COUNT(*) as data_points
      FROM metrics_snapshots
      WHERE ${whereClause}
      GROUP BY metric_type
    `).all(...params);

    // Also get latest values
    const latest = db.prepare(`
      SELECT metric_type, value, period_start, period_end
      FROM metrics_snapshots
      WHERE source = 'github' AND org_id = ?
      ORDER BY period_end DESC
      LIMIT 10
    `).all(req.orgId);

    res.json({ metrics, latest });
  } catch (err) {
    console.error('GitHub metrics error:', err);
    res.status(500).json({ error: 'Failed to fetch GitHub metrics' });
  }
});

/**
 * GET /api/metrics/jira
 * Jira-specific metrics with full detail.
 */
router.get('/jira', (req, res) => {
  try {
    const db = getDb();
    const { period } = req.query;

    let whereClause = "source = 'jira' AND org_id = ?";
    const params = [req.orgId];

    if (period === 'pre') {
      whereClause += ' AND is_ai_period = 0';
    } else if (period === 'post') {
      whereClause += ' AND is_ai_period = 1';
    }

    const metrics = db.prepare(`
      SELECT metric_type, AVG(value) as avg_value,
             MIN(value) as min_value, MAX(value) as max_value,
             COUNT(*) as data_points
      FROM metrics_snapshots
      WHERE ${whereClause}
      GROUP BY metric_type
    `).all(...params);

    const latest = db.prepare(`
      SELECT metric_type, value, period_start, period_end
      FROM metrics_snapshots
      WHERE source = 'jira' AND org_id = ?
      ORDER BY period_end DESC
      LIMIT 10
    `).all(req.orgId);

    res.json({ metrics, latest });
  } catch (err) {
    console.error('Jira metrics error:', err);
    res.status(500).json({ error: 'Failed to fetch Jira metrics' });
  }
});

/**
 * GET /api/metrics/timeline
 * Time-series data for charting — returns monthly data points.
 */
router.get('/timeline', (req, res) => {
  try {
    const db = getDb();
    const { metricType, months = 12 } = req.query;

    if (!metricType) {
      return res.status(400).json({ error: 'metricType query parameter is required' });
    }

    const since = new Date();
    since.setMonth(since.getMonth() - parseInt(months, 10));

    const dataPoints = db.prepare(`
      SELECT period_start, period_end, value, is_ai_period, source, metadata
      FROM metrics_snapshots
      WHERE org_id = ? AND metric_type = ? AND period_start >= ?
      ORDER BY period_start ASC
    `).all(req.orgId, metricType, since.toISOString().split('T')[0]);

    // Get adoption date for chart annotation
    const aiTool = db.prepare(
      'SELECT adoption_date FROM ai_tools WHERE org_id = ? ORDER BY adoption_date ASC LIMIT 1'
    ).get(req.orgId);

    res.json({
      metricType,
      adoptionDate: aiTool?.adoption_date || null,
      dataPoints: dataPoints.map((dp) => ({
        ...dp,
        is_ai_period: Boolean(dp.is_ai_period),
        metadata: JSON.parse(dp.metadata || '{}'),
      })),
    });
  } catch (err) {
    console.error('Timeline metrics error:', err);
    res.status(500).json({ error: 'Failed to fetch timeline data' });
  }
});

/**
 * GET /api/metrics/team
 * Per-team metric breakdown.
 */
router.get('/team', (req, res) => {
  try {
    const db = getDb();
    const { period } = req.query;

    // Get teams
    const teams = db.prepare('SELECT * FROM teams WHERE org_id = ?').all(req.orgId);

    let aiPeriodFilter = '';
    if (period === 'pre') aiPeriodFilter = ' AND ms.is_ai_period = 0';
    else if (period === 'post') aiPeriodFilter = ' AND ms.is_ai_period = 1';

    const teamMetrics = teams.map((team) => {
      const metrics = db.prepare(`
        SELECT ms.metric_type, AVG(ms.value) as avg_value, COUNT(*) as data_points
        FROM metrics_snapshots ms
        WHERE ms.org_id = ? AND ms.team_id = ?${aiPeriodFilter}
        GROUP BY ms.metric_type
      `).all(req.orgId, team.id);

      return {
        team: { id: team.id, name: team.name, members: JSON.parse(team.members || '[]') },
        metrics,
      };
    });

    // Also include org-wide metrics (no team filter) for comparison
    const orgMetrics = db.prepare(`
      SELECT metric_type, AVG(value) as avg_value, COUNT(*) as data_points
      FROM metrics_snapshots
      WHERE org_id = ?${period === 'pre' ? ' AND is_ai_period = 0' : period === 'post' ? ' AND is_ai_period = 1' : ''}
      GROUP BY metric_type
    `).all(req.orgId);

    res.json({
      teamMetrics,
      orgWideMetrics: orgMetrics,
    });
  } catch (err) {
    console.error('Team metrics error:', err);
    res.status(500).json({ error: 'Failed to fetch team metrics' });
  }
});

export default router;
