/**
 * Authentication routes — register, login, current user.
 */

import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import config from '../../../config/default.js';
import { getDb } from '../models/database.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

/**
 * POST /api/auth/register
 * Creates a new organization and its first admin user.
 */
router.post('/register', async (req, res) => {
  try {
    const { email, password, name, orgName } = req.body;

    if (!email || !password || !name || !orgName) {
      return res.status(400).json({ error: 'email, password, name, and orgName are required' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const db = getDb();

    // Check for existing email
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      return res.status(409).json({ error: 'Email already registered' });
    }

    const orgId = uuidv4();
    const userId = uuidv4();
    const slug = orgName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const passwordHash = await bcrypt.hash(password, config.auth.saltRounds);

    // Create org and user in a transaction
    const insertOrg = db.prepare(
      'INSERT INTO organizations (id, name, slug) VALUES (?, ?, ?)'
    );
    const insertUser = db.prepare(
      'INSERT INTO users (id, org_id, email, password_hash, name, role) VALUES (?, ?, ?, ?, ?, ?)'
    );

    const transaction = db.transaction(() => {
      insertOrg.run(orgId, orgName, slug);
      insertUser.run(userId, orgId, email, passwordHash, name, 'admin');
    });

    transaction();

    // Generate JWT
    const token = jwt.sign(
      { userId, orgId, role: 'admin' },
      config.auth.jwtSecret,
      { expiresIn: config.auth.jwtExpiresIn }
    );

    res.status(201).json({
      token,
      user: { id: userId, email, name, role: 'admin' },
      organization: { id: orgId, name: orgName, slug },
    });
  } catch (err) {
    console.error('Registration error:', err);
    res.status(500).json({ error: 'Registration failed' });
  }
});

/**
 * POST /api/auth/login
 * Authenticate with email/password, receive a JWT.
 */
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'email and password are required' });
    }

    const db = getDb();
    const user = db.prepare(
      'SELECT id, org_id, email, password_hash, name, role FROM users WHERE email = ?'
    ).get(email);

    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const org = db.prepare('SELECT id, name, slug FROM organizations WHERE id = ?').get(user.org_id);

    const token = jwt.sign(
      { userId: user.id, orgId: user.org_id, role: user.role },
      config.auth.jwtSecret,
      { expiresIn: config.auth.jwtExpiresIn }
    );

    res.json({
      token,
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
      organization: org,
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login failed' });
  }
});

/**
 * GET /api/auth/me
 * Return the currently authenticated user.
 */
router.get('/me', requireAuth, (req, res) => {
  const db = getDb();
  const org = db.prepare('SELECT id, name, slug FROM organizations WHERE id = ?').get(req.orgId);

  res.json({
    user: req.user,
    organization: org,
  });
});

export default router;
