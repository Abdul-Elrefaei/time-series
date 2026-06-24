# Repository Structure

## Web application

```
time-series-dashboard/dashboard/
├── src/
│   ├── app/api/              API routes
│   ├── components/           Dashboard UI and charts
│   └── lib/                  TypeScript MPS implementation
├── python_backend/           Python bridges for CSV analysis
└── r_backend/                Simulation bridge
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
|------|---------|
| `src/app/api/upload/route.ts` | CSV upload handler |
| `src/app/api/shibo-mps/route.ts` | Research MPS bridge |
| `src/app/api/mps/route.ts` | Full Python runner |
| `src/app/api/original-mps/route.ts` | Synthetic DGP simulation |

## Backend scripts

| File | Purpose |
|------|---------|
| `python_backend/shibo_mps_bridge.py` | Connects uploads to `MPS_functions.py` |
| `python_backend/run_mps_from_csv.py` | Standalone CSV analysis runner |
| `r_backend/original_mps_bridge.py` | Simulation endpoint |
