# Dashboard Application

Next.js application for the Time Series Dashboard. See the [project README](../../README.md) for context.

## Setup

```bash
npm install
npm run dev        # development server on port 3000
npm run build      # production build
npm run start      # serve production build
```

## Environment variables

Copy `.env.example` to `.env.local` and adjust for your system:

| Variable | Description | Default |
|----------|-------------|---------|
| `MPS_PYTHON` | Python interpreter for backend scripts | `python3` |
| `MPS_REPO_DIR` | Path to `time-series/MPS` research code | auto-detected relative to repo root |
| `R_HOME` | R installation path (required for rpy2) | system R |

## Key directories

```
src/
  app/api/          API routes (mps, shibo-mps, upload)
  components/       Dashboard UI and Plotly charts
  lib/              TypeScript MPS implementation (browser fallback)
python_backend/     Python scripts called by API routes
r_backend/          R bridge for simulation endpoints
public/
  sample_datasets/  Example CSV files for testing
```

## Input data

CSV with a timestamp or index column and one numeric value column. Minimum ~100 observations recommended for stable MPS results.

## Dependencies

See `package.json` for frontend packages and `python_backend/requirements.txt` for Python packages.
