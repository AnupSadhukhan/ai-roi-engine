# AI ROI Attribution Engine

**Measure the actual dollar value of your AI tool investments.**

The AI ROI Engine connects to your team's GitHub and Jira, measures productivity metrics before and after AI tool adoption, and shows CIOs exactly what their AI spend is delivering.

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Set up environment
cp .env.example .env
# Edit .env with your settings

# 3. Seed demo data
npm run db:seed

# 4. Start development server
npm run dev
```

Open `http://localhost:5173` — login with `demo@example.com` / `demo123`

## Demo Dashboard

Open `demo-dashboard.html` in any browser for an instant interactive demo — no setup required.

## What It Measures

### GitHub Metrics
- PR merge time (before vs. after AI)
- Code review turnaround time
- PR throughput per developer/team
- Merge success rate

### Jira Metrics
- Ticket resolution time
- Sprint velocity (story points)
- Cycle time distribution
- Story completion rate

### ROI Calculations
- Developer hours saved per month
- Dollar value of productivity gains
- Monthly/annual net savings
- Payback period on AI investment
- Multi-year projections with confidence bands

### Industry Benchmarks
- Compare against 200+ companies
- Percentile rankings per metric
- Segmented by industry and company size

## Architecture

```
ai-roi-engine/
├── src/
│   ├── server/           # Express.js backend
│   │   ├── index.js      # Server entry point
│   │   ├── models/       # SQLite database
│   │   ├── services/     # GitHub, Jira, ROI engine
│   │   ├── routes/       # API endpoints
│   │   ├── middleware/    # Auth middleware
│   │   └── seed.js       # Demo data seeder
│   ├── client/           # React frontend (Vite)
│   │   ├── components/   # Reusable UI components
│   │   ├── pages/        # Dashboard, Metrics, ROI, Benchmarks, Settings
│   │   ├── hooks/        # Custom React hooks
│   │   └── utils/        # Formatters and helpers
│   └── shared/           # Shared types/constants
├── config/               # Configuration defaults
├── demo-dashboard.html   # Standalone demo (no server needed)
├── Dockerfile            # Production container
└── docker-compose.yml    # Docker deployment
```

## Deployment

### Docker
```bash
docker-compose up -d
```

### Manual
```bash
npm run build
NODE_ENV=production npm start
```

## Connecting Real Data

1. **GitHub**: Generate a Personal Access Token with `repo` and `read:org` scopes
2. **Jira**: Create an API token at https://id.atlassian.com/manage-profile/security/api-tokens
3. Connect both through the Settings page in the app

## API Endpoints

| Endpoint | Description |
|---|---|
| `GET /api/roi/summary` | Dashboard ROI overview |
| `GET /api/roi/detailed` | Full ROI breakdown |
| `GET /api/roi/benchmarks` | Industry comparison |
| `GET /api/metrics/overview` | Pre/post AI metric comparison |
| `GET /api/metrics/timeline` | Time-series for charts |
| `GET /api/metrics/team` | Per-team breakdown |

## The Data Flywheel

Every company that connects builds the benchmark database. After 200 companies, these benchmarks become the industry standard that CIOs reference when evaluating AI investments — creating a powerful network effect moat.

## License

Proprietary — All rights reserved.
