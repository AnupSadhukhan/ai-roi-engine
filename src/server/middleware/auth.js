/**
 * JWT authentication middleware.
 * Verifies tokens and attaches user/org context to requests.
 */

import jwt from 'jsonwebtoken';
import config from '../../../config/default.js';
import { getDb } from '../models/database.js';

/**
 * Require a valid JWT token. Attaches req.user and req.orgId.
 */
export function requireAuth(req, res, next) {
  const header = req.headers.authorization;

  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const token = header.slice(7);

  try {
    const payload = jwt.verify(token, config.auth.jwtSecret);
    const db = getDb();
    const user = db.prepare('SELECT id, org_id, email, name, role FROM users WHERE id = ?').get(payload.userId);

    if (!user) {
      return res.status(401).json({ error: 'User not found' });
    }

    req.user = user;
    req.orgId = user.org_id;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired' });
    }
    return res.status(401).json({ error: 'Invalid token' });
  }
}

/**
 * Require the user to have admin role.
 * Must be used after requireAuth.
 */
export function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
}

/**
 * Optional auth — attaches user if token present, but doesn't block.
 */
export function optionalAuth(req, res, next) {
  const header = req.headers.authorization;

  if (!header || !header.startsWith('Bearer ')) {
    return next();
  }

  try {
    const token = header.slice(7);
    const payload = jwt.verify(token, config.auth.jwtSecret);
    const db = getDb();
    req.user = db.prepare('SELECT id, org_id, email, name, role FROM users WHERE id = ?').get(payload.userId);
    if (req.user) {
      req.orgId = req.user.org_id;
    }
  } catch {
    // Token invalid — proceed without auth
  }

  next();
}

export default { requireAuth, requireAdmin, optionalAuth };
