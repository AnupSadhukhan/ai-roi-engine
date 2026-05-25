/**
 * AI ROI Attribution Engine — Main Express Server
 *
 * Serves the API for measuring and reporting the dollar value
 * of AI tool investments in engineering organizations.
 */

import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { initDatabase } from './models/database.js';
import authRoutes from './routes/auth.js';
import integrationsRoutes from './routes/integrations.js';
import metricsRoutes from './routes/metrics.js';
import roiRoutes from './routes/roi.js';
import settingsRoutes from './routes/settings.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

// ─── Middleware ─────────────────────────────────────────────────────

app.use(cors({
  origin: process.env.NODE_ENV === 'production'
    ? process.env.ALLOWED_ORIGINS?.split(',')
    : ['http://localhost:5173', 'http://localhost:3001'],
  credentials: true,
}));

app.use(express.json({ limit: '10mb' }));

// Request logging in development
if (process.env.NODE_ENV !== 'production') {
  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      const duration = Date.now() - start;
      if (!req.url.includes('/assets/')) {
        console.log(`${req.method} ${req.url} ${res.statusCode} ${duration}ms`);
      }
    });
    next();
  });
}

// ─── API Routes ────────────────────────────────────────────────────

app.use('/api/auth', authRoutes);
app.use('/api/integrations', integrationsRoutes);
app.use('/api/metrics', metricsRoutes);
app.use('/api/roi', roiRoutes);
app.use('/api/settings', settingsRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ─── Static Files (Production) ─────────────────────────────────────

if (process.env.NODE_ENV === 'production') {
  const distPath = path.join(__dirname, '../../dist');
  app.use(express.static(distPath));

  // SPA fallback — serve index.html for all non-API routes
  app.get('*', (req, res) => {
    if (!req.url.startsWith('/api/')) {
      res.sendFile(path.join(distPath, 'index.html'));
    }
  });
}

// ─── Error Handling ────────────────────────────────────────────────

app.use((err, req, res, _next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    error: process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err.message,
  });
});

// ─── Start ─────────────────────────────────────────────────────────

try {
  console.log('Initializing database...');
  initDatabase();
  console.log('Database ready.');

  app.listen(PORT, () => {
    console.log(`\n  AI ROI Attribution Engine`);
    console.log(`  API running on http://localhost:${PORT}`);
    console.log(`  Environment: ${process.env.NODE_ENV || 'development'}\n`);
  });
} catch (err) {
  console.error('Failed to start server:', err);
  process.exit(1);
}

export default app;
