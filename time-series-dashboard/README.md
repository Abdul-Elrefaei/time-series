# Time Series Dashboard

Web dashboard for time series analysis using Model Prediction Sets (MPS) algorithm.

## Overview

Dashboard for analyzing time series data with adaptive model selection. Users upload CSV files and the system runs MPS analysis for nonstationary data.

## Quick Start

```bash
cd dashboard
npm install
npm run dev
```

Open http://localhost:3000

## Features

- CSV file upload with automatic data detection
- MPS algorithm for adaptive model selection
- Interactive charts with Plotly.js
- Analysis of AR, MA, TAR, STAR, and Neural Network models
- Real-time miscoverage tracking

## Usage

1. Upload CSV file with time series data
2. System automatically detects date and value columns
3. Configure MPS parameters
4. Run analysis and view results

## Technology

- Frontend: Next.js, React, TypeScript
- Charts: Plotly.js
- Backend: Python with NumPy
- Integration: R via rpy2

## License

MIT 