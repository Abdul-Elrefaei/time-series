#!/usr/bin/env python3
import sys
import os
import json
import time
import math
import glob
from pathlib import Path
from typing import Optional, Tuple, List
import datetime

import numpy as np
import pandas as pd

# Optional heavy deps are guarded; we only import if models require them
try:
    from sklearn.ensemble import RandomForestRegressor
except Exception:
    RandomForestRegressor = None

try:
    import statsmodels.api as sm
    from statsmodels.tsa.ar_model import AutoReg
except Exception:
    AutoReg = None


def _read_config() -> dict:
    if len(sys.argv) > 1:
        return json.loads(sys.argv[1])
    data = sys.stdin.read()
    return json.loads(data) if data else {}


def _load_series_from_csv(csv_path: str, timestamp_col: Optional[str], value_col: Optional[str]) -> np.ndarray:
    df = pd.read_csv(csv_path)
    if value_col and value_col in df.columns:
        values = df[value_col].astype(float).to_numpy()
        return values
    # Fallback: use first numeric column
    for col in df.columns:
        if pd.api.types.is_numeric_dtype(df[col]):
            return df[col].astype(float).to_numpy()
    raise ValueError("No numeric column found in CSV")


def _difference(series: np.ndarray, use_diff: bool) -> np.ndarray:
    if not use_diff:
        return series
    if series.shape[0] < 2:
        raise ValueError("Not enough data points to difference the series")
    return np.diff(series)


def _create_lagged_xy(values: np.ndarray, lag: int) -> Tuple[np.ndarray, np.ndarray]:
    X, y = [], []
    for i in range(len(values) - lag):
        X.append(values[i:i + lag])
        y.append(values[i + lag])
    return np.array(X, dtype=float), np.array(y, dtype=float)


def _fit_predict_rf(X: np.ndarray, y: np.ndarray, t: int) -> float:
    if RandomForestRegressor is None:
        return float("nan")
    model = RandomForestRegressor(n_estimators=100, random_state=42)
    model.fit(X[:t, :], y[:t])
    pred = model.predict(X[t:t + 1, :])[0]
    return float(pred)


def _fit_predict_ar(values: np.ndarray, horizon_index: int, p: int) -> float:
    if AutoReg is None:
        return float("nan")
    # Train data up to horizon_index (exclusive)
    train = values[:horizon_index]
    if len(train) <= p:
        return float("nan")
    try:
        model = AutoReg(train, lags=p, old_names=False)
        res = model.fit()
        # Forecast next step at index horizon_index
        pred = res.predict(start=len(train), end=len(train))
        return float(pred.iloc[0])
    except Exception:
        return float("nan")


def _build_loss_matrix(values: np.ndarray, models: List[str], lag: int = 10, min_train: Optional[int] = None) -> pd.DataFrame:
    # Build lagged features for ML models
    X, y = _create_lagged_xy(values, lag)
    n = y.shape[0]
    if min_train is None:
        min_train = max(50, lag + 1)
    min_train = min(min_train, n - 1)

    losses = []
    cols = []
    # Determine horizon index mapping: y[t] corresponds to values[lag + t]
    # We'll iterate t from min_train to n-1 inclusive, and gather one row per t

    # Prepare column names in order
    for m in models:
        cols.append(m)

    for t in range(min_train, n):
        row_errs: List[float] = []
        horizon_index = lag + t  # index in original values for the actual next target
        actual = values[horizon_index]

        for m in models:
            if m.upper() == 'RF':
                if t <= 0 or X.shape[0] <= t:
                    row_errs.append(float("nan"))
                else:
                    pred = _fit_predict_rf(X, y, t)
                    row_errs.append((pred - actual) ** 2)
            elif m.upper().startswith('AR'):
                try:
                    p = int(m[2:]) if len(m) > 2 else 1
                except Exception:
                    p = 1
                pred = _fit_predict_ar(values, horizon_index, p)
                row_errs.append((pred - actual) ** 2 if not math.isnan(pred) else float("nan"))
            else:
                # Unsupported model in fast runner
                row_errs.append(float("nan"))
        losses.append(row_errs)

    loss_df = pd.DataFrame(losses, columns=cols)
    # Drop columns that are entirely NaN
    loss_df = loss_df.dropna(axis=1, how='all')
    # Replace remaining NaNs with column means (or big number if empty)
    for c in loss_df.columns:
        if loss_df[c].isna().all():
            loss_df[c] = 1e9
        else:
            loss_df[c] = loss_df[c].fillna(loss_df[c].mean())
    return loss_df




def _find_latest_mps_log(search_dir: Path) -> Optional[Path]:
    candidates = sorted(search_dir.glob('MPS_logs_*.csv'), key=lambda p: p.stat().st_mtime, reverse=True)
    return candidates[0] if candidates else None


def _parse_models_field(field: str) -> List[str]:
    # Handle both string lists and actual lists
    if isinstance(field, list):
        return field
    
    # Examples: "['model00' 'model1' 'RF']" or "['AR1' 'AR2']"
    s = str(field).strip()
    if not s:
        return []
    # Remove brackets
    s = s.strip('[]')
    # Remove quotes and split by space/commas
    s = s.replace("'", "").replace("\"", "")
    # Split on spaces while keeping tokens
    tokens = [tok for tok in s.replace(',', ' ').split() if tok]
    return tokens


def _moving_avg(arr: List[float], window: int) -> List[float]:
    if window <= 1:
        return arr
    out: List[float] = []
    cum = 0.0
    q: List[float] = []
    for i, v in enumerate(arr):
        q.append(v)
        cum += v
        if len(q) > window:
            cum -= q.pop(0)
        out.append(cum / len(q))
    return out


def main():
    cfg = _read_config()

    # Inputs
    csv_path = cfg.get('csv_path')
    timestamp_col = cfg.get('timestamp_col')
    value_col = cfg.get('value_col')
    data_values = cfg.get('data') or cfg.get('values')
    differencing = bool(cfg.get('differencing', False))
    models = cfg.get('models') or ['RF', 'AR1', 'AR2', 'AR3', 'AR4']
    mps_params = cfg.get('mps_params') or {}
    artifacts_dir = Path(cfg.get('artifacts_dir') or Path.cwd())
    artifacts_dir.mkdir(parents=True, exist_ok=True)

    # Load series
    if csv_path:
        values = _load_series_from_csv(csv_path, timestamp_col, value_col)
    elif isinstance(data_values, list) and len(data_values) > 0:
        values = np.array([float(v) for v in data_values], dtype=float)
    else:
        raise ValueError('Provide either csv_path or data (numeric array)')

    # Preprocess
    values = _difference(values, differencing)

    # Build loss matrix (fast, CPU-friendly defaults)
    lag = int(cfg.get('lag', 10))
    min_train = int(cfg.get('min_train', max(50, lag + 1)))
    loss_df = _build_loss_matrix(values, models, lag=lag, min_train=min_train)

    # MPS parameters
    alpha_bar = float(mps_params.get('alpha_bar', 0.2))
    gamma = float(mps_params.get('gamma', 0.1))
    lambda_max = float(mps_params.get('lambda_max', 2000.0))
    beta_search = int(mps_params.get('beta_search', 20))
    alpha_search = int(mps_params.get('alpha_search', 20))
    bootstrap = int(mps_params.get('bootstrap', 50))
    start_n0 = mps_params.get('start_n0')
    if start_n0 is None:
        start_n0 = max(50, int(0.3 * len(loss_df)))
    start_n0 = int(min(max(1, start_n0), max(2, len(loss_df) - 2)))

    label = cfg.get('label', 'full_implementation')

    # Ensure MPS writes in artifacts_dir
    os.chdir(str(artifacts_dir))

    # Import MPS:
    #   1. Try the original research code (requires Python ≥3.10 and TensorFlow).
    #   2. Fall back to MPS_functions_compat (pure-Python bootstrap MCS, no rpy2).
    compat_dir = str(Path(__file__).parent)
    if compat_dir not in sys.path:
        sys.path.insert(0, compat_dir)

    mps_repo_dir = cfg.get('mps_repo_dir')
    if mps_repo_dir and mps_repo_dir not in sys.path:
        sys.path.append(mps_repo_dir)

    try:
        from MPS_functions import MPS  # type: ignore
        implementation = 'MPS (Li & Zheng 2025) — original research code'
        print("[MPS] Using original MPS_functions.py", file=sys.stderr)
    except Exception as e_orig:
        print(f"[MPS] Original MPS_functions not available ({e_orig}); "
              "using pure-Python compat", file=sys.stderr)
        from MPS_functions_compat import MPS  # type: ignore
        implementation = 'MPS (Li & Zheng 2025) — Python bootstrap MCS'

    _ = MPS(
        loss_df,
        start_n0,
        alpha_bar,
        gamma,
        lambda_max,
        beta_search  = beta_search,
        alpha_search = alpha_search,
        bootstrap    = bootstrap,
        lable        = label,
    )

    # Locate latest log
    log_path = _find_latest_mps_log(artifacts_dir)
    if log_path is None:
        raise RuntimeError('MPS did not produce a log file')

    log_df = pd.read_csv(log_path)
    # Parse outputs
    time_steps = log_df['t'].tolist() if 't' in log_df.columns else list(range(len(log_df)))

    # Set sizes
    def set_size(col: str) -> List[int]:
        sizes: List[int] = []
        for s in log_df[col].tolist():
            sizes.append(len(_parse_models_field(s)))
        return sizes

    mps_set_size = set_size('MPS') if 'MPS' in log_df.columns else []
    mcs_set_size = set_size('uncal_MPS') if 'uncal_MPS' in log_df.columns else []

    # Miscoverage arrays
    mps_misc = log_df['mis_cover_rate'].astype(float).tolist() if 'mis_cover_rate' in log_df.columns else []
    mcs_misc = log_df['uncal_cover_rate'].astype(float).tolist() if 'uncal_cover_rate' in log_df.columns else []

    window = int(mps_params.get('window_size', 100))
    mps_misc_ma = _moving_avg(mps_misc, window) if mps_misc else []
    mcs_misc_ma = _moving_avg(mcs_misc, window) if mcs_misc else []

    alpha_t = log_df['alpha_t'].astype(float).tolist() if 'alpha_t' in log_df.columns else []
    lambda_t = log_df['lambda_t'].astype(float).tolist() if 'lambda_t' in log_df.columns else []

    result = {
        'success': True,
        'data': {
            'time_steps': time_steps,
            'mps_set_size': mps_set_size,
            'mcs_set_size': mcs_set_size,
            'mps_miscoverage_rate': mps_misc_ma if mps_misc_ma else mps_misc,
            'mcs_miscoverage_rate': mcs_misc_ma if mcs_misc_ma else mcs_misc,
            'alpha_t_values': alpha_t,
            'lambda_t_values': lambda_t,
            'models': list(loss_df.columns),
            'artifacts': {
                'log_csv': str(log_path)
            },
            'implementation': implementation,
            'server_timestamp': time.time()
        }
    }

    print(json.dumps(result, default=str))


if __name__ == '__main__':
    try:
        main()
    except Exception as e:
        error = {
            'success': False,
            'error': str(e)
        }
        print(json.dumps(error)) 