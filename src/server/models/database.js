/**
 * SQLite database setup and initialization.
 * Uses better-sqlite3 for synchronous, high-performance local storage.
 */

import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import config from '../../../config/default.js';

let db;

/**
 * Initialize the database connection and create all tables.
 * Called once on server startup.
 */
export function initDatabase() {
  const dbPath = config.database.path;
  const dbDir = path.dirname(dbPath);

  // Ensure the data directory exists
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  db = new Database(dbPath);

  // Enable WAL mode for better concurrent read performance
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  createTables();
  createIndexes();

  return db;
}

/**
 * Get the active database instance.
 */
export function getDb() {
  if (!db) {
    throw new Error('Database not initialized. Call initDatabase() first.');
  }
  return db;
}

function createTables() {
  db.exec(`
    -- Organizations are the top-level tenant
    CREATE TABLE IF NOT EXISTS organizations (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      settings TEXT DEFAULT '{}',
      created_at TEXT DEFAULT (datetime('now'))
    );

    -- Users belong to an organization
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member', 'viewer')),
      created_at TEXT DEFAULT (datetime('now'))
    );

    -- Connected integrations (GitHub, Jira, etc.)
    CREATE TABLE IF NOT EXISTS integrations (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      type TEXT NOT NULL CHECK (type IN ('github', 'jira')),
      config TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'error', 'syncing')),
      last_sync_at TEXT,
      connected_at TEXT DEFAULT (datetime('now'))
    );

    -- AI tools being tracked (Copilot, Cursor, ChatGPT, etc.)
    CREATE TABLE IF NOT EXISTS ai_tools (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      monthly_cost REAL NOT NULL DEFAULT 0,
      seat_count INTEGER NOT NULL DEFAULT 1,
      adoption_date TEXT NOT NULL,
      team_ids TEXT DEFAULT '[]',
      created_at TEXT DEFAULT (datetime('now'))
    );

    -- Engineering teams within an org
    CREATE TABLE IF NOT EXISTS teams (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      members TEXT DEFAULT '[]',
      created_at TEXT DEFAULT (datetime('now'))
    );

    -- Time-series metric snapshots from integrations
    CREATE TABLE IF NOT EXISTS metrics_snapshots (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      team_id TEXT REFERENCES teams(id),
      source TEXT NOT NULL CHECK (source IN ('github', 'jira', 'manual')),
      metric_type TEXT NOT NULL,
      period_start TEXT NOT NULL,
      period_end TEXT NOT NULL,
      value REAL NOT NULL,
      metadata TEXT DEFAULT '{}',
      is_ai_period INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    -- Industry benchmarks for comparison
    CREATE TABLE IF NOT EXISTS benchmarks (
      id TEXT PRIMARY KEY,
      industry TEXT NOT NULL,
      company_size TEXT NOT NULL,
      metric_type TEXT NOT NULL,
      avg_value REAL NOT NULL,
      percentile_25 REAL NOT NULL,
      percentile_75 REAL NOT NULL,
      sample_size INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    -- API keys for programmatic access
    CREATE TABLE IF NOT EXISTS api_keys (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      key_hash TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      last_used TEXT
    );
  `);
}

function createIndexes() {
  db.exec(`
    -- Organization lookups
    CREATE INDEX IF NOT EXISTS idx_organizations_slug ON organizations(slug);

    -- User lookups
    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
    CREATE INDEX IF NOT EXISTS idx_users_org_id ON users(org_id);

    -- Integration lookups
    CREATE INDEX IF NOT EXISTS idx_integrations_org_id ON integrations(org_id);
    CREATE INDEX IF NOT EXISTS idx_integrations_org_type ON integrations(org_id, type);

    -- AI tool lookups
    CREATE INDEX IF NOT EXISTS idx_ai_tools_org_id ON ai_tools(org_id);

    -- Team lookups
    CREATE INDEX IF NOT EXISTS idx_teams_org_id ON teams(org_id);

    -- Metric queries — the most performance-critical indexes
    CREATE INDEX IF NOT EXISTS idx_metrics_org_type_period
      ON metrics_snapshots(org_id, metric_type, period_start, period_end);
    CREATE INDEX IF NOT EXISTS idx_metrics_org_source
      ON metrics_snapshots(org_id, source, period_start);
    CREATE INDEX IF NOT EXISTS idx_metrics_org_ai_period
      ON metrics_snapshots(org_id, is_ai_period, metric_type);
    CREATE INDEX IF NOT EXISTS idx_metrics_team
      ON metrics_snapshots(team_id, metric_type, period_start);

    -- Benchmark lookups
    CREATE INDEX IF NOT EXISTS idx_benchmarks_industry_size
      ON benchmarks(industry, company_size, metric_type);

    -- API key lookups
    CREATE INDEX IF NOT EXISTS idx_api_keys_org_id ON api_keys(org_id);
    CREATE INDEX IF NOT EXISTS idx_api_keys_hash ON api_keys(key_hash);
  `);
}

export default { initDatabase, getDb };
