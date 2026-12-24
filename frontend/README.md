# Dashboard frontend

React dashboard for the Developer Productivity project, built with Vite and Recharts.
See the main README for what it shows and how demo mode works.

## Commands

Needs Node 22.12+ (22.x) or 24+.

```bash
npm install
npm run dev           # http://localhost:5173, reads the API on localhost:8000
npm test              # Vitest and React Testing Library
npm run build         # production build in dist/
npm run export-demo   # refresh public/data/metrics.json (Django must be running)
```

## Files

- `src/App.jsx`: loads the data, holds the filter, lays out the page
- `src/api.js`: fetches from the API, or from the demo file if the API fails
- `src/metrics.js`: turns API rows into summary and developer numbers
- `src/SummaryCards.jsx`, `src/MetricChart.jsx`, `src/DeveloperTable.jsx`: the page sections
- `scripts/export-demo.js`: writes the demo file
