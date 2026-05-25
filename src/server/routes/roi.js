/**
 * ROI routes — the money routes. Dashboard summaries, detailed breakdowns,
 * benchmark comparisons, projections, and exportable reports.
 */

import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { ROIEngine } from '../services/roi-engine.js';
import { getDb } from '../models/database.js';

const router = Router();

router.use(requireAuth);

/**
 * GET /api/roi/summary
 * High-level ROI dashboard data — the "headline numbers."
 */
router.get('/summary', async (req, res) => {
  try {
    const engine = new ROIEngine();
    const summary = await engine.getROISummary(req.orgId);
    res.json(summary);
  } catch (err) {
    console.error('ROI summary error:', err);
    res.status(500).json({ error: 'Failed to calculate ROI summary' });
  }
});

/**
 * GET /api/roi/detailed
 * Full ROI breakdown with time savings, dollar values, per-metric deltas.
 */
router.get('/detailed', async (req, res) => {
  try {
    const hourlyCost = req.query.hourlyCost ? parseFloat(req.query.hourlyCost) : undefined;
    const engine = new ROIEngine();
    const result = await engine.calculateROI(req.orgId, { hourlyCost });
    res.json(result);
  } catch (err) {
    console.error('ROI detailed error:', err);
    res.status(500).json({ error: 'Failed to calculate detailed ROI' });
  }
});

/**
 * GET /api/roi/benchmarks
 * Compare org metrics against industry benchmarks.
 */
router.get('/benchmarks', async (req, res) => {
  try {
    const { industry = 'Software / SaaS', companySize = '51-200' } = req.query;

    const db = getDb();
    const engine = new ROIEngine();

    // Get current (post-AI) metric averages for the org
    const postMetrics = db.prepare(`
      SELECT metric_type, AVG(value) as avg_value
      FROM metrics_snapshots
      WHERE org_id = ? AND is_ai_period = 1
      GROUP BY metric_type
    `).all(req.orgId);

    // Build a flat map for the benchmark comparison
    const orgMetrics = {};
    for (const m of postMetrics) {
      orgMetrics[m.metric_type] = m.avg_value;
    }

    const comparison = engine.generateBenchmarkComparison(orgMetrics, industry, companySize);
    res.json(comparison);
  } catch (err) {
    console.error('Benchmark comparison error:', err);
    res.status(500).json({ error: 'Failed to generate benchmark comparison' });
  }
});

/**
 * GET /api/roi/projections
 * Projected annual savings based on current trends.
 */
router.get('/projections', async (req, res) => {
  try {
    const engine = new ROIEngine();
    const result = await engine.calculateROI(req.orgId);

    if (result.status !== 'success') {
      return res.json(result);
    }

    res.json({
      status: 'success',
      data: result.data.annualProjection,
    });
  } catch (err) {
    console.error('ROI projections error:', err);
    res.status(500).json({ error: 'Failed to calculate projections' });
  }
});

/**
 * GET /api/roi/export
 * Export the full ROI report as JSON (suitable for exec presentations, PDF rendering, etc.)
 */
router.get('/export', async (req, res) => {
  try {
    const engine = new ROIEngine();
    const result = await engine.calculateROI(req.orgId);

    if (result.status !== 'success') {
      return res.json(result);
    }

    const db = getDb();
    const org = db.prepare('SELECT name, slug FROM organizations WHERE id = ?').get(req.orgId);

    // Build the export document
    const exportDoc = {
      reportTitle: `AI ROI Report — ${org.name}`,
      generatedAt: new Date().toISOString(),
      organization: org.name,
      executive_summary: {
        totalInvestment: result.data.summary.totalInvestment,
        totalSavings: result.data.summary.totalSavings,
        netROI: result.data.summary.netROI,
        roiPercentage: result.data.summary.roiPercentage,
        paybackPeriodMonths: result.data.summary.paybackPeriodMonths,
        monthsTracked: result.data.summary.monthsTracked,
      },
      aiTools: result.data.aiTools,
      timeSavings: result.data.timeSavings,
      dollarValue: result.data.dollarValue,
      metricDeltas: result.data.deltas,
      annualProjection: result.data.annualProjection,
    };

    // Set headers for download
    const filename = `roi-report-${org.slug}-${new Date().toISOString().split('T')[0]}.json`;
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Type', 'application/json');
    res.json(exportDoc);
  } catch (err) {
    console.error('ROI export error:', err);
    res.status(500).json({ error: 'Failed to export ROI report' });
  }
});

export default router;
