# Repository Structure

## Web application

```
time-series-dashboard/dashboard/
├── src/
│   ├── app/api/              Next.js API routes
│   ├── components/           Dashboard UI and Plotly charts
│   └── lib/                  TypeScript MPS fallback (browser-only)
├── python_backend/           Python scripts for MPS execution
└── public/sample_datasets/   Example CSV files
```

## Research code

```
time-series/MPS/
├── MPS_functions.py          Core algorithm and data-generating processes
├── MPS_sim_*.py              Simulation experiments
├── realdata_*.py             Real-data analysis scripts
└── real_data/                VIX and ETT datasets
```

## API routes

| File | Purpose |
|---|---|
| `src/app/api/upload/route.ts` | Saves uploaded CSV to public/uploads/ |
| `src/app/api/shibo-mps/route.ts` | Main MPS analysis endpoint |
| `src/app/api/mps/route.ts` | Alternate Python entry point |

## Backend scripts

| File | Purpose |
|---|---|
| `python_backend/MPS_functions_compat.py` | Pure-Python MPS algorithm and bootstrap MCS |
| `python_backend/shibo_mps_bridge.py` | Builds loss matrix, runs MPS, returns JSON |
| `python_backend/run_mps_from_csv.py` | Standalone CSV analysis runner |
