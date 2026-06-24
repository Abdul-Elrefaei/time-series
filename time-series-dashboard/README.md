# Time Series Dashboard

Web interface for MPS (Model Prediction Sets) analysis based on the work of Shibo Li and Yao Zheng. See the [root README](../README.md) for project overview and attribution.

## Run locally

```bash
cd dashboard
npm install
npm run dev
```

The app runs at [http://localhost:3000](http://localhost:3000).

## Backend setup (optional)

The dashboard can run MPS entirely in the browser. For the full Python/R pipeline:

```bash
cd dashboard/python_backend
pip install -r requirements.txt
```

Copy `.env.example` to `.env.local` in the `dashboard/` directory and set paths for your machine.

Requirements: Python 3.10+, R 4.x (for rpy2), Node.js 18+.

## Usage

1. Open the Upload tab and select a CSV file.
2. Confirm the detected date and value columns.
3. Adjust MPS parameters (target miscoverage, window size, model list).
4. Run analysis and review results in the charts tab.

## API routes

| Route | Description |
|-------|-------------|
| `/api/upload` | Save uploaded CSV to server |
| `/api/shibo-mps` | Run MPS via the Li & Zheng Python/R bridge |
| `/api/mps` | Run MPS via the Python CSV runner |
| `/api/original-mps` | Synthetic DGP demo (development only) |

## Reference

Li, S. and Zheng, Y. "Online Conformal Model Selection for Nonstationary Time Series." arXiv:2506.05544.

## License

MIT
