/**
 * Demo data seeder.
 *
 * Creates a compelling, realistic dataset for "TechCorp" — a mid-size SaaS company
 * that adopted GitHub Copilot 6 months ago and saw measurable productivity gains.
 *
 * The data has natural variance to look believable in charts:
 * - Slight upward/downward trends within each period
 * - Random noise around the mean
 * - Seasonal dips (holiday periods)
 * - A visible inflection point at the adoption date
 *
 * Run: node src/server/seed.js
 */

import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { initDatabase, getDb } from './models/database.js';
import config from '../../config/default.js';

// ─── Constants ─────────────────────────────────────────────────────

const ORG_ID = uuidv4();
const USER_ID = uuidv4();

// Teams
const TEAMS = [
  {
    id: uuidv4(),
    name: 'Platform',
    members: ['alice.chen', 'bob.kim', 'carol.davis', 'dan.smith', 'eva.jones'],
  },
  {
    id: uuidv4(),
    name: 'Product',
    members: ['frank.lee', 'grace.wu', 'henry.patel', 'iris.garcia', 'jack.brown', 'kate.miller'],
  },
  {
    id: uuidv4(),
    name: 'DevOps',
    members: ['liam.wilson', 'maya.taylor', 'noah.anderson'],
  },
];

const TOTAL_DEVS = TEAMS.reduce((s, t) => s + t.members.length, 0); // 14

// AI adoption: 6 months ago
const NOW = new Date();
const ADOPTION_DATE = new Date(NOW);
ADOPTION_DATE.setMonth(ADOPTION_DATE.getMonth() - 6);
const ADOPTION_DATE_STR = ADOPTION_DATE.toISOString().split('T')[0];

// Data range: 12 months (6 pre + 6 post)
const DATA_START = new Date(ADOPTION_DATE);
DATA_START.setMonth(DATA_START.getMonth() - 6);

// ─── Helpers ───────────────────────────────────────────────────────

/**
 * Generate a value with natural variance around a target.
 * Adds noise, a slight trend, and occasional dips.
 */
function noisyValue(base, noise = 0.12, trend = 0, monthIndex = 0) {
  const trendAdjust = base * trend * monthIndex;
  const randomNoise = base * noise * (Math.random() * 2 - 1);

  // Occasional dip (simulating holiday/vacation months)
  const isHoliday = monthIndex === 5 || monthIndex === 11; // June-ish and Dec-ish
  const holidayDip = isHoliday ? base * -0.08 : 0;

  return Math.max(0, base + trendAdjust + randomNoise + holidayDip);
}

/**
 * Round to 2 decimal places.
 */
function r2(val) {
  return Math.round(val * 100) / 100;
}

/**
 * Get a date string for a month offset from the data start.
 */
function monthDate(offset) {
  const d = new Date(DATA_START);
  d.setMonth(d.getMonth() + offset);
  return d.toISOString().split('T')[0];
}

// ─── Main Seed Function ────────────────────────────────────────────

async function seed() {
  console.log('Initializing database...');
  initDatabase();
  const db = getDb();

  // Clear existing data
  console.log('Clearing existing data...');
  db.exec(`
    DELETE FROM metrics_snapshots;
    DELETE FROM benchmarks;
    DELETE FROM api_keys;
    DELETE FROM ai_tools;
    DELETE FROM teams;
    DELETE FROM integrations;
    DELETE FROM users;
    DELETE FROM organizations;
  `);

  // ── Organization ─────────────────────────────────────────────────

  console.log('Creating TechCorp organization...');
  db.prepare(
    'INSERT INTO organizations (id, name, slug, settings) VALUES (?, ?, ?, ?)'
  ).run(
    ORG_ID,
    'TechCorp',
    'techcorp',
    JSON.stringify({
      industry: 'Software / SaaS',
      companySize: '51-200',
      devHourlyCost: 85,
    })
  );

  // ── Demo user ────────────────────────────────────────────────────

  console.log('Creating demo user (demo@example.com / demo123)...');
  const passwordHash = await bcrypt.hash('demo123', config.auth.saltRounds);
  db.prepare(
    'INSERT INTO users (id, org_id, email, password_hash, name, role) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(USER_ID, ORG_ID, 'demo@example.com', passwordHash, 'Alex Demo', 'admin');

  // ── Teams ────────────────────────────────────────────────────────

  console.log('Creating teams...');
  const insertTeam = db.prepare(
    'INSERT INTO teams (id, org_id, name, members) VALUES (?, ?, ?, ?)'
  );
  for (const team of TEAMS) {
    insertTeam.run(team.id, ORG_ID, team.name, JSON.stringify(team.members));
  }

  // ── AI Tools ─────────────────────────────────────────────────────

  console.log('Adding GitHub Copilot...');
  db.prepare(
    `INSERT INTO ai_tools (id, org_id, name, type, monthly_cost, seat_count, adoption_date, team_ids)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    uuidv4(),
    ORG_ID,
    'GitHub Copilot Business',
    'code_assistant',
    19,           // $19/seat/month
    TOTAL_DEVS,   // 14 developers
    ADOPTION_DATE_STR,
    JSON.stringify(TEAMS.map((t) => t.id))
  );

  // ── Integrations ─────────────────────────────────────────────────

  console.log('Adding mock integrations...');
  db.prepare(
    `INSERT INTO integrations (id, org_id, type, config, status, last_sync_at)
     VALUES (?, ?, 'github', ?, 'active', datetime('now'))`
  ).run(uuidv4(), ORG_ID, JSON.stringify({ accessToken: 'demo-token' }));

  db.prepare(
    `INSERT INTO integrations (id, org_id, type, config, status, last_sync_at)
     VALUES (?, ?, 'jira', ?, 'active', datetime('now'))`
  ).run(
    uuidv4(),
    ORG_ID,
    JSON.stringify({ domain: 'techcorp', email: 'admin@techcorp.io', apiToken: 'demo-token' })
  );

  // ── Metrics Snapshots ────────────────────────────────────────────

  console.log('Generating 12 months of metric data...');

  const insertMetric = db.prepare(
    `INSERT INTO metrics_snapshots
     (id, org_id, team_id, source, metric_type, period_start, period_end, value, metadata, is_ai_period)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const insertTransaction = db.transaction((rows) => {
    for (const row of rows) {
      insertMetric.run(...row);
    }
  });

  const metricRows = [];

  for (let m = 0; m < 12; m++) {
    const isAIPeriod = m >= 6 ? 1 : 0;
    const postMonthIndex = m >= 6 ? m - 6 : 0;
    const pStart = monthDate(m);
    const pEnd = monthDate(m + 1);

    // ── GitHub Metrics ───────────────────────────────────────────

    // PR Merge Time (hours): Pre=100.8h (4.2 days), Post=50.4h (2.1 days)
    // Gradual improvement over the 6 post-AI months
    const prMergeBase = isAIPeriod
      ? 100.8 * (1 - 0.5 * (0.6 + 0.4 * (postMonthIndex / 5))) // ramps from ~70h to ~50h
      : 100.8;
    for (const team of TEAMS) {
      const teamNoise = team.name === 'DevOps' ? 0.15 : 0.10; // DevOps has more variance
      metricRows.push([
        uuidv4(), ORG_ID, team.id, 'github', 'pr_merge_time',
        pStart, pEnd, r2(noisyValue(prMergeBase, teamNoise, isAIPeriod ? -0.01 : 0.005, m)),
        '{}', isAIPeriod,
      ]);
    }

    // Code Review Time (hours): Pre=8.5h, Post=4.2h
    const reviewBase = isAIPeriod
      ? 8.5 * (1 - 0.51 * (0.5 + 0.5 * (postMonthIndex / 5)))
      : 8.5;
    for (const team of TEAMS) {
      metricRows.push([
        uuidv4(), ORG_ID, team.id, 'github', 'pr_review_time',
        pStart, pEnd, r2(noisyValue(reviewBase, 0.12, isAIPeriod ? -0.008 : 0.003, m)),
        '{}', isAIPeriod,
      ]);
    }

    // PR Throughput (PRs/week): Pre=12, Post=19
    const throughputBase = isAIPeriod
      ? 12 + 7 * (0.5 + 0.5 * (postMonthIndex / 5))
      : 12;
    for (const team of TEAMS) {
      const teamScale = team.members.length / 5; // scale by team size
      metricRows.push([
        uuidv4(), ORG_ID, team.id, 'github', 'pr_throughput',
        pStart, pEnd, r2(noisyValue(throughputBase * teamScale, 0.10, isAIPeriod ? 0.005 : 0, m)),
        '{}', isAIPeriod,
      ]);
    }

    // First Review Time (hours): Pre=6.2h, Post=3.1h
    const firstReviewBase = isAIPeriod
      ? 6.2 * (1 - 0.5 * (0.5 + 0.5 * (postMonthIndex / 5)))
      : 6.2;
    metricRows.push([
      uuidv4(), ORG_ID, null, 'github', 'first_review_time',
      pStart, pEnd, r2(noisyValue(firstReviewBase, 0.15, 0, m)),
      '{}', isAIPeriod,
    ]);

    // Commits per PR: Pre=4.8, Post=3.2 (cleaner, more focused PRs)
    const commitsBase = isAIPeriod
      ? 4.8 * (1 - 0.33 * (0.5 + 0.5 * (postMonthIndex / 5)))
      : 4.8;
    metricRows.push([
      uuidv4(), ORG_ID, null, 'github', 'commits_per_pr',
      pStart, pEnd, r2(noisyValue(commitsBase, 0.10, 0, m)),
      '{}', isAIPeriod,
    ]);

    // Merge Success Rate (%): Pre=82%, Post=91%
    const mergeRateBase = isAIPeriod
      ? 82 + 9 * (0.5 + 0.5 * (postMonthIndex / 5))
      : 82;
    metricRows.push([
      uuidv4(), ORG_ID, null, 'github', 'merge_success_rate',
      pStart, pEnd, r2(Math.min(98, noisyValue(mergeRateBase, 0.04, 0, m))),
      '{}', isAIPeriod,
    ]);

    // ── Jira Metrics ─────────────────────────────────────────────

    // Ticket Resolution Time (days): Pre=5.3d, Post=3.1d
    const ticketResBase = isAIPeriod
      ? 5.3 * (1 - 0.42 * (0.5 + 0.5 * (postMonthIndex / 5)))
      : 5.3;
    for (const team of TEAMS) {
      metricRows.push([
        uuidv4(), ORG_ID, team.id, 'jira', 'ticket_resolution_time',
        pStart, pEnd, r2(noisyValue(ticketResBase, 0.12, isAIPeriod ? -0.008 : 0.003, m)),
        '{}', isAIPeriod,
      ]);
    }

    // First Response Time (hours): Pre=4.1h, Post=2.3h
    const firstRespBase = isAIPeriod
      ? 4.1 * (1 - 0.44 * (0.5 + 0.5 * (postMonthIndex / 5)))
      : 4.1;
    metricRows.push([
      uuidv4(), ORG_ID, null, 'jira', 'ticket_first_response',
      pStart, pEnd, r2(noisyValue(firstRespBase, 0.15, 0, m)),
      '{}', isAIPeriod,
    ]);

    // Tickets Completed per month: Pre=48, Post=67
    const ticketsBase = isAIPeriod
      ? 48 + 19 * (0.4 + 0.6 * (postMonthIndex / 5))
      : 48;
    for (const team of TEAMS) {
      const teamScale = team.members.length / 5;
      metricRows.push([
        uuidv4(), ORG_ID, team.id, 'jira', 'tickets_completed',
        pStart, pEnd, Math.round(noisyValue(ticketsBase * teamScale, 0.10, 0, m)),
        '{}', isAIPeriod,
      ]);
    }

    // Story Points Completed per sprint: Pre=34, Post=48
    const storyPtsBase = isAIPeriod
      ? 34 + 14 * (0.4 + 0.6 * (postMonthIndex / 5))
      : 34;
    for (const team of TEAMS) {
      const teamScale = team.members.length / 5;
      metricRows.push([
        uuidv4(), ORG_ID, team.id, 'jira', 'story_points_completed',
        pStart, pEnd, Math.round(noisyValue(storyPtsBase * teamScale, 0.10, 0, m)),
        '{}', isAIPeriod,
      ]);
    }

    // Sprint Velocity (points): Pre=34, Post=48
    const velocityBase = isAIPeriod
      ? 34 + 14 * (0.4 + 0.6 * (postMonthIndex / 5))
      : 34;
    metricRows.push([
      uuidv4(), ORG_ID, null, 'jira', 'sprint_velocity',
      pStart, pEnd, Math.round(noisyValue(velocityBase, 0.08, 0, m)),
      '{}', isAIPeriod,
    ]);

    // Cycle Time (hours): Pre=42h, Post=26h
    const cycleBase = isAIPeriod
      ? 42 * (1 - 0.38 * (0.5 + 0.5 * (postMonthIndex / 5)))
      : 42;
    metricRows.push([
      uuidv4(), ORG_ID, null, 'jira', 'cycle_time',
      pStart, pEnd, r2(noisyValue(cycleBase, 0.12, 0, m)),
      '{}', isAIPeriod,
    ]);
  }

  console.log(`Inserting ${metricRows.length} metric snapshots...`);
  insertTransaction(metricRows);

  // ── Benchmarks ───────────────────────────────────────────────────

  console.log('Seeding industry benchmarks...');

  const insertBenchmark = db.prepare(
    `INSERT INTO benchmarks (id, industry, company_size, metric_type, avg_value, percentile_25, percentile_75, sample_size)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const benchmarkData = [
    // Software / SaaS, 51-200 employees
    { metric: 'pr_merge_time',          avg: 72, p25: 48, p75: 120, n: 342 },
    { metric: 'pr_review_time',         avg: 6.5, p25: 3.2, p75: 12.0, n: 342 },
    { metric: 'pr_throughput',          avg: 15, p25: 8, p75: 24, n: 342 },
    { metric: 'first_review_time',      avg: 5.0, p25: 2.5, p75: 10.0, n: 298 },
    { metric: 'commits_per_pr',         avg: 3.8, p25: 2.0, p75: 6.0, n: 342 },
    { metric: 'merge_success_rate',     avg: 85, p25: 75, p75: 93, n: 342 },
    { metric: 'ticket_resolution_time', avg: 4.5, p25: 2.5, p75: 8.0, n: 289 },
    { metric: 'ticket_first_response',  avg: 3.5, p25: 1.5, p75: 6.0, n: 289 },
    { metric: 'tickets_completed',      avg: 55, p25: 30, p75: 85, n: 289 },
    { metric: 'story_points_completed', avg: 40, p25: 25, p75: 60, n: 256 },
    { metric: 'sprint_velocity',        avg: 38, p25: 22, p75: 55, n: 256 },
    { metric: 'cycle_time',             avg: 36, p25: 18, p75: 60, n: 289 },
  ];

  const sizes = ['1-50', '51-200', '201-1000', '1001-5000', '5000+'];
  const industries = ['Software / SaaS', 'Fintech', 'Healthcare Tech', 'E-commerce'];

  for (const industry of industries) {
    for (const size of sizes) {
      // Scale benchmarks slightly by company size and industry
      const sizeScale = sizes.indexOf(size) * 0.05 + 0.9;  // larger companies are slightly slower
      const industryScale = industries.indexOf(industry) * 0.08 + 0.95;

      for (const bm of benchmarkData) {
        insertBenchmark.run(
          uuidv4(),
          industry,
          size,
          bm.metric,
          r2(bm.avg * sizeScale * industryScale),
          r2(bm.p25 * sizeScale * industryScale),
          r2(bm.p75 * sizeScale * industryScale),
          Math.round(bm.n * (1 + Math.random() * 0.3 - 0.15))
        );
      }
    }
  }

  // ── Summary ──────────────────────────────────────────────────────

  const metricCount = db.prepare('SELECT COUNT(*) as count FROM metrics_snapshots').get();
  const benchmarkCount = db.prepare('SELECT COUNT(*) as count FROM benchmarks').get();

  console.log('\n' + '═'.repeat(60));
  console.log('  Demo data seeded successfully!');
  console.log('═'.repeat(60));
  console.log(`  Organization:     TechCorp`);
  console.log(`  Teams:            ${TEAMS.length} (${TOTAL_DEVS} developers)`);
  console.log(`  AI Tool:          GitHub Copilot Business ($19/seat × ${TOTAL_DEVS} seats)`);
  console.log(`  Adoption Date:    ${ADOPTION_DATE_STR}`);
  console.log(`  Metrics:          ${metricCount.count} snapshots (12 months)`);
  console.log(`  Benchmarks:       ${benchmarkCount.count} data points`);
  console.log(`  Monthly AI Cost:  $${19 * TOTAL_DEVS}/month`);
  console.log('─'.repeat(60));
  console.log('  Login:  demo@example.com');
  console.log('  Pass:   demo123');
  console.log('═'.repeat(60) + '\n');
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
