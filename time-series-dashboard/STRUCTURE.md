# Repository Structure

## Main Dashboard Files

- `dashboard/src/components/time-series-dashboard.tsx` - Main dashboard component (2067 lines)
- `dashboard/src/lib/mps-algorithm.ts` - MPS algorithm implementation (607 lines)
- `dashboard/src/components/PlotlyCharts.tsx` - Chart components

## API and Backend

- `dashboard/src/app/api/mps/route.ts` - Main API endpoint
- `dashboard/r_backend/original_mps_bridge.py` - Python backend bridge
- `dashboard/python_backend/requirements.txt` - Dependencies (numpy, rpy2)

## Configuration

- `dashboard/package.json` - Project dependencies
- `dashboard/next.config.ts` - Next.js configuration
- `dashboard/tailwind.config.ts` - Styling configuration

## Documentation

- `README.md` - Main project overview
- `ABSTRACT_250.md` - Research abstract (250 words)
- `dashboard/README.md` - Dashboard user guide
- `dashboard/RESEARCH_ABSTRACT.md` - Detailed research documentation

## Core Functionality

The dashboard allows users to:
1. Upload CSV files with time series data
2. Automatically detect date and value columns
3. Run MPS analysis on uploaded data
4. View interactive results and charts

## Technology Stack

- Frontend: Next.js, React, TypeScript
- Charts: Plotly.js
- Backend: Python, NumPy
- Integration: R via rpy2 