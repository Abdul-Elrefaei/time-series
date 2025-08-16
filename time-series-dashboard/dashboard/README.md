# Time Series Dashboard

Dashboard for Model Prediction Sets (MPS) analysis with CSV file uploads.

## Quick Start

```bash
npm install
npm run dev
```

Open http://localhost:3000

## Key Files

- `src/components/time-series-dashboard.tsx` - Main dashboard component
- `src/lib/mps-algorithm.ts` - MPS algorithm implementation  
- `src/app/api/mps/route.ts` - API endpoint for analysis
- `r_backend/original_mps_bridge.py` - Python backend bridge
- `python_backend/requirements.txt` - Dependencies (numpy, rpy2)

## Usage

1. Upload CSV file with time series data
2. System detects date and value columns
3. Configure MPS analysis parameters
4. View results and charts

## Data Format

CSV files with:
- Date/time column
- Numeric value column

Example:
```csv
date,value
2023-01-01,100.5
2023-01-02,102.1
```

## Technology

- Frontend: Next.js, React, TypeScript
- Charts: Plotly.js  
- Backend: Python, NumPy
- Integration: R via rpy2
