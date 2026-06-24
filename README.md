# Time Series MPS Dashboard

A web dashboard that runs the Model Prediction Set (MPS) algorithm from the paper "Online Conformal Model Selection for Nonstationary Time Series" by Shibo Li and Yao Zheng (arXiv:2506.05544, 2025).

Upload a CSV, run the analysis, and get back a concrete answer: which forecasting model to use right now, and how confident the algorithm is about that choice.

## Attribution

| Contribution | Author(s) |
|---|---|
| MPS algorithm and research code | Shibo Li, Yao Zheng (University of Connecticut) |
| Web dashboard | Abdulrahman Elrefaei |

Paper: Li, S. and Zheng, Y. "Online Conformal Model Selection for Nonstationary Time Series." arXiv:2506.05544 (2025).

## What this does

Standard model selection (AIC, BIC, cross-validation) picks one model and sticks with it. That breaks down when time series data shifts regimes — financial volatility spikes, energy demand patterns change, economic structure shifts.

MPS maintains a *set* of candidate models at each time step. The set expands when conditions are uncertain and contracts when one model clearly dominates. The algorithm guarantees that the true best model is in the set at a user-specified long-run rate (default: 80% of the time, i.e., miscoverage target 0.2).

The dashboard runs the full algorithm and shows:
- Which specific models are recommended right now
- How often each model was best across the analysis window
- How the recommendation changed over time (the regime-switching pattern)
- Whether the miscoverage guarantee is being met

## Architecture

```
Browser
  |
  |-- Upload CSV ---------> /api/upload
  |                              |
  |                         public/uploads/<hash>.csv
  |
  |-- Run Analysis -------> /api/shibo-mps
                                 |
                            shibo_mps_bridge.py
                                 |
                          _build_loss_matrix()
                          |   |   |
                          RF  AR1  AR2
                          (one-step-ahead squared errors, rolling window)
                                 |
                          MPS_functions_compat.py
                          - _mcs_pvalues()     bootstrap T_max statistic
                          - mcs_at_alpha()     model confidence set at level alpha
                          - MPS()              Algorithm 1, Li & Zheng 2025
                            - beta_t           how well historical MCS predicted current winner
                            - alpha_t          penalized set size objective
                            - lambda_t         adaptive penalty weight (control loop)
                                 |
                           JSON response
                           - time_steps
                           - mps_miscoverage_rate   (binary, per step)
                           - mps_set_size
                           - mps_inclusion          (per-model binary matrix)
                           - best_model_per_step
                           - latest_recommendation
                           - model_stats
                                 |
                        PlotlyCharts.tsx
                        - ModelSelectionHeatmap   which models in M_t over time
                        - ModelSummaryChart       % best vs % in set per model
                        - ResearchPlots           miscoverage rate + set size
                        - Recommendation card     current answer
```

## Quick start

```bash
cd time-series-dashboard/dashboard
npm install
npm run dev
```

Open http://localhost:3000. Upload a CSV, click Run MPS Analysis.

Python backend (required for the MPS algorithm):

```bash
pip install numpy pandas scikit-learn statsmodels
```

Python 3.9+ is sufficient. No R required.

## Repository layout

```
time-series/
├── README.md
├── time-series/
│   └── MPS/                      Original research code (Li & Zheng)
│       ├── MPS_functions.py
│       ├── MPS_sim_*.py
│       └── real_data/
└── time-series-dashboard/
    └── dashboard/
        ├── src/
        │   ├── app/api/          Next.js API routes
        │   ├── components/       Dashboard UI and chart components
        │   └── lib/              TypeScript MPS fallback (browser-only)
        ├── python_backend/
        │   ├── MPS_functions_compat.py   Pure-Python MPS + bootstrap MCS
        │   ├── shibo_mps_bridge.py       Loss matrix builder + MPS runner
        │   └── run_mps_from_csv.py       Alternate entry point
        └── public/
            └── sample_datasets/  VIX and ETT-h1 example CSVs
```

## Input format

Any CSV with a date or index column and one numeric value column:

```
date,value
2020-01-02,18.84
2020-01-03,17.42
```

Minimum ~100 rows for stable results. The sample datasets include 500 rows of synthetic VIX and ETT-style data.

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | Next.js 15, React 19, TypeScript, Tailwind CSS |
| Charts | Plotly.js |
| Python backend | NumPy, pandas, scikit-learn, statsmodels |
| Algorithm | Pure Python, no R dependency |

## License

MIT. See time-series-dashboard/LICENSE.
