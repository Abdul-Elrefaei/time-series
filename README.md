# Time Series Dashboard

A web application for analyzing nonstationary time series using Model Prediction Sets (MPS). The dashboard provides a browser-based workflow for the algorithm developed by Shibo Li and Yao Zheng (University of Connecticut): upload a CSV, configure parameters, and inspect model selection results over time.

## Background

Standard model selection methods (AIC, BIC, cross-validation) assume relatively stable data-generating processes. When a time series shifts regimes, fixed selection criteria often fail to maintain reliable coverage. MPS addresses this by updating its selection threshold online based on recent miscoverage, targeting a user-specified rate (typically 0.2).

This repository contains:

- **`time-series-dashboard/`** — Next.js web application (frontend, API routes, Python bridges)
- **`time-series/MPS/`** — Research implementation: MPS algorithm, simulation scripts, and benchmark datasets (VIX, ETT)

## Authors and attribution

| Role | Name |
|------|------|
| MPS algorithm and research code | Shibo Li, Yao Zheng |
| Web dashboard | Abdulrahman Elrefaei |

Paper: Li, S. and Zheng, Y. "Online Conformal Model Selection for Nonstationary Time Series." [arXiv:2506.05544](https://arxiv.org/abs/2506.05544).

## Features

- CSV upload with automatic column detection
- MPS analysis with configurable parameters (alpha_bar, gamma, lambda_max, bootstrap size)
- Candidate models including AR, MA, random forest, TAR, and STAR
- Interactive Plotly charts for miscoverage rates, model set sizes, and time series views
- Three execution paths: Python/R backend, research bridge, and in-browser TypeScript fallback

## Quick start

```bash
cd time-series-dashboard/dashboard
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

For full Python/R analysis, install backend dependencies:

```bash
cd time-series-dashboard/dashboard/python_backend
pip install -r requirements.txt
```

Set environment variables if needed (see `.env.example` in the dashboard directory).

## Project structure

```
time-series/
├── README.md
├── time-series/
│   └── MPS/                    # Research implementation (Li & Zheng)
│       ├── MPS_functions.py
│       ├── MPS_sim_*.py
│       └── real_data/
└── time-series-dashboard/
    └── dashboard/
        ├── src/                # Next.js frontend and API routes
        ├── python_backend/     # Python bridges for MPS execution
        ├── r_backend/          # Synthetic DGP demo bridge
        └── public/sample_datasets/
```

## Data format

Upload CSV files with a date or index column and a numeric value column:

```csv
date,value
2023-01-01,100.5
2023-01-02,102.1
```

Sample datasets are included in `time-series-dashboard/dashboard/public/sample_datasets/`.

## Tech stack

| Layer | Tools |
|-------|-------|
| Frontend | Next.js 15, React 19, TypeScript, Tailwind CSS |
| Visualization | Plotly.js |
| Backend | Python (NumPy, pandas, scikit-learn, statsmodels) |
| Statistics | R via rpy2 (Model Confidence Set procedure) |

## License

MIT — see [time-series-dashboard/LICENSE](time-series-dashboard/LICENSE).
