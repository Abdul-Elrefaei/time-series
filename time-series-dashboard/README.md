# Time Series Dashboard

Web interface for MPS (Model Prediction Sets) analysis. See the [root README](../README.md) for background, architecture, and attribution.

## Run locally

```bash
cd dashboard
npm install
npm run dev
```

Opens at http://localhost:3000.

## Python backend

The dashboard calls a Python subprocess for the MPS algorithm. Install dependencies once:

```bash
pip install numpy pandas scikit-learn statsmodels
```

Python 3.9+ required. No R required.

## Usage

1. Go to the Upload tab and select a CSV (date column + numeric value column).
2. Set the target miscoverage rate (default 0.2 = tolerate being wrong 20% of the time).
3. Select which models to compare (RF, AR1, AR2).
4. Click Run MPS Analysis.
5. Results appear in the MPS Analysis tab:
   - Current recommendation: which model(s) to use now
   - Model statistics: how often each model was best
   - Selection heatmap: how the recommended set changed over time
   - Miscoverage rate: whether the coverage guarantee is holding

## API routes

| Route | What it does |
|---|---|
| `/api/upload` | Saves uploaded CSV to `public/uploads/` |
| `/api/shibo-mps` | Runs the full MPS algorithm via Python |
| `/api/mps` | Alternate Python entry point |

## Reference

Li, S. and Zheng, Y. "Online Conformal Model Selection for Nonstationary Time Series." arXiv:2506.05544 (2025).
