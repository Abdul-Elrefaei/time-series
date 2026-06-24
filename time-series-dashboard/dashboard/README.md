# Dashboard Application

Next.js app for the MPS dashboard. See the [project README](../../README.md) for full context.

**MPS algorithm:** Shibo Li, Yao Zheng (University of Connecticut)
**Dashboard:** Abdulrahman Elrefaei

## Setup

```bash
npm install
npm run dev       # dev server, port 3000
npm run build     # production build
npm run start     # serve production build
```

## Environment variables

Copy `.env.example` to `.env` and adjust if needed:

| Variable | Description | Default |
|---|---|---|
| `MPS_PYTHON` | Python interpreter | `python3` |
| `MPS_REPO_DIR` | Path to research code | auto-detected |

## Directory layout

```
src/
  app/api/          Next.js API routes (upload, shibo-mps, mps)
  components/       Dashboard UI (time-series-dashboard.tsx, PlotlyCharts.tsx)
  lib/              TypeScript MPS implementation (browser fallback)
python_backend/
  MPS_functions_compat.py   Pure-Python MPS algorithm + bootstrap MCS
  shibo_mps_bridge.py       Builds loss matrix, runs MPS, returns JSON
  run_mps_from_csv.py       Alternate entry point
public/
  sample_datasets/  VIX_sample.csv, ETT_daily_sample.csv (500 rows each)
```

## Input data

CSV with a timestamp or index column and one numeric value column. At least 100 rows recommended.

## Dependencies

Frontend: `package.json`
Python: `python_backend/requirements.txt`

## Reference

Li, S. and Zheng, Y. "Online Conformal Model Selection for Nonstationary Time Series." arXiv:2506.05544 (2025).
