/**
 * Settings routes — organization config, AI tools, teams.
 */

import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../models/database.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

// ─── Organization Settings ─────────────────────────────────────────

/**
 * GET /api/settings/organization
 */
router.get('/organization', (req, res) => {
  const db = getDb();
  const org = db.prepare('SELECT * FROM organizations WHERE id = ?').get(req.orgId);

  if (!org) {
    return res.status(404).json({ error: 'Organization not found' });
  }

  res.json({
    id: org.id,
    name: org.name,
    slug: org.slug,
    settings: JSON.parse(org.settings || '{}'),
    createdAt: org.created_at,
  });
});

/**
 * PUT /api/settings/organization
 * Update org name and settings (hourly cost, industry, company size, etc.)
 */
router.put('/organization', requireAdmin, (req, res) => {
  try {
    const { name, settings } = req.body;
    const db = getDb();

    const updates = [];
    const params = [];

    if (name) {
      updates.push('name = ?');
      params.push(name);
    }

    if (settings) {
      // Merge with existing settings
      const org = db.prepare('SELECT settings FROM organizations WHERE id = ?').get(req.orgId);
      const existing = JSON.parse(org?.settings || '{}');
      const merged = { ...existing, ...settings };
      updates.push('settings = ?');
      params.push(JSON.stringify(merged));
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'Nothing to update' });
    }

    params.push(req.orgId);
    db.prepare(`UPDATE organizations SET ${updates.join(', ')} WHERE id = ?`).run(...params);

    // Return updated org
    const updated = db.prepare('SELECT * FROM organizations WHERE id = ?').get(req.orgId);
    res.json({
      id: updated.id,
      name: updated.name,
      slug: updated.slug,
      settings: JSON.parse(updated.settings || '{}'),
    });
  } catch (err) {
    console.error('Update org error:', err);
    res.status(500).json({ error: 'Failed to update organization' });
  }
});

// ─── AI Tools ──────────────────────────────────────────────────────

/**
 * POST /api/settings/ai-tools
 * Track a new AI tool with its cost.
 */
router.post('/ai-tools', requireAdmin, (req, res) => {
  try {
    const { name, type, monthlyCost, seatCount, adoptionDate, teamIds } = req.body;

    if (!name || !type || monthlyCost === undefined || !adoptionDate) {
      return res.status(400).json({
        error: 'name, type, monthlyCost, and adoptionDate are required',
      });
    }

    const db = getDb();
    const id = uuidv4();

    db.prepare(
      `INSERT INTO ai_tools (id, org_id, name, type, monthly_cost, seat_count, adoption_date, team_ids)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      req.orgId,
      name,
      type,
      monthlyCost,
      seatCount || 1,
      adoptionDate,
      JSON.stringify(teamIds || [])
    );

    // After adding a tool, re-tag metric snapshots that fall after the adoption date
    db.prepare(
      `UPDATE metrics_snapshots SET is_ai_period = 1
       WHERE org_id = ? AND period_start >= ?`
    ).run(req.orgId, adoptionDate);

    const tool = db.prepare('SELECT * FROM ai_tools WHERE id = ?').get(id);
    res.status(201).json({
      ...tool,
      team_ids: JSON.parse(tool.team_ids || '[]'),
    });
  } catch (err) {
    console.error('Add AI tool error:', err);
    res.status(500).json({ error: 'Failed to add AI tool' });
  }
});

/**
 * GET /api/settings/ai-tools
 * List all tracked AI tools for the org.
 */
router.get('/ai-tools', (req, res) => {
  const db = getDb();
  const tools = db.prepare('SELECT * FROM ai_tools WHERE org_id = ? ORDER BY adoption_date DESC').all(req.orgId);

  res.json({
    tools: tools.map((t) => ({
      ...t,
      team_ids: JSON.parse(t.team_ids || '[]'),
      totalMonthlyCost: t.monthly_cost * t.seat_count,
    })),
  });
});

/**
 * PUT /api/settings/ai-tools/:id
 * Update an AI tool's cost, seats, etc.
 */
router.put('/ai-tools/:id', requireAdmin, (req, res) => {
  try {
    const db = getDb();
    const tool = db.prepare('SELECT * FROM ai_tools WHERE id = ? AND org_id = ?').get(
      req.params.id,
      req.orgId
    );

    if (!tool) {
      return res.status(404).json({ error: 'AI tool not found' });
    }

    const { name, type, monthlyCost, seatCount, adoptionDate, teamIds } = req.body;

    const updates = [];
    const params = [];

    if (name !== undefined) { updates.push('name = ?'); params.push(name); }
    if (type !== undefined) { updates.push('type = ?'); params.push(type); }
    if (monthlyCost !== undefined) { updates.push('monthly_cost = ?'); params.push(monthlyCost); }
    if (seatCount !== undefined) { updates.push('seat_count = ?'); params.push(seatCount); }
    if (adoptionDate !== undefined) { updates.push('adoption_date = ?'); params.push(adoptionDate); }
    if (teamIds !== undefined) { updates.push('team_ids = ?'); params.push(JSON.stringify(teamIds)); }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'Nothing to update' });
    }

    params.push(req.params.id, req.orgId);
    db.prepare(
      `UPDATE ai_tools SET ${updates.join(', ')} WHERE id = ? AND org_id = ?`
    ).run(...params);

    const updated = db.prepare('SELECT * FROM ai_tools WHERE id = ?').get(req.params.id);
    res.json({
      ...updated,
      team_ids: JSON.parse(updated.team_ids || '[]'),
    });
  } catch (err) {
    console.error('Update AI tool error:', err);
    res.status(500).json({ error: 'Failed to update AI tool' });
  }
});

// ─── Teams ─────────────────────────────────────────────────────────

/**
 * POST /api/settings/teams
 * Create a new team.
 */
router.post('/teams', requireAdmin, (req, res) => {
  try {
    const { name, members } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'name is required' });
    }

    const db = getDb();
    const id = uuidv4();

    db.prepare(
      'INSERT INTO teams (id, org_id, name, members) VALUES (?, ?, ?, ?)'
    ).run(id, req.orgId, name, JSON.stringify(members || []));

    const team = db.prepare('SELECT * FROM teams WHERE id = ?').get(id);
    res.status(201).json({
      ...team,
      members: JSON.parse(team.members || '[]'),
    });
  } catch (err) {
    console.error('Create team error:', err);
    res.status(500).json({ error: 'Failed to create team' });
  }
});

/**
 * GET /api/settings/teams
 * List all teams for the org.
 */
router.get('/teams', (req, res) => {
  const db = getDb();
  const teams = db.prepare('SELECT * FROM teams WHERE org_id = ?').all(req.orgId);

  res.json({
    teams: teams.map((t) => ({
      ...t,
      members: JSON.parse(t.members || '[]'),
    })),
  });
});

export default router;
