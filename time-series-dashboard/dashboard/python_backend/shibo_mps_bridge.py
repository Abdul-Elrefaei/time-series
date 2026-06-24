#!/usr/bin/env python3
"""
MPS research bridge for the dashboard.

Builds a loss matrix from an uploaded CSV (Random Forest + AR models), then
runs the Li & Zheng (2025) MPS algorithm via MPS_functions_compat — a
pure-Python implementation that requires no rpy2/R and runs on Python 3.9+.
"""

import sys
import os
import json
import time
import tempfile

import numpy as np
import pandas as pd
from pathlib import Path

# Ensure this directory is on the path so MPS_functions_compat is importable
sys.path.insert(0, str(Path(__file__).parent))

from MPS_functions_compat import MPS  # noqa: E402


# ─────────────────────────────────────────────────────────────────────────────
# Loss-matrix construction
# ─────────────────────────────────────────────────────────────────────────────

def _load_series(csv_path: str, value_col: str) -> np.ndarray:
    df = pd.read_csv(csv_path)
    if value_col in df.columns:
        return df[value_col].astype(float).to_numpy()
    # Fall back to first numeric column
    for col in df.columns:
        if pd.api.types.is_numeric_dtype(df[col]):
            print(f"[shibo-mps] value_col '{value_col}' not found; using '{col}'",
                  file=sys.stderr)
            return df[col].astype(float).to_numpy()
    raise ValueError(f"No numeric column found.  Columns: {list(df.columns)}")


def _create_sequences(data: np.ndarray, lag: int):
    """Create (X, y) pairs with lagged features."""
    X, y = [], []
    for i in range(len(data) - lag):
        X.append(data[i:i + lag])
        y.append(data[i + lag])
    return np.array(X, dtype=float), np.array(y, dtype=float)


def _build_loss_matrix(data: np.ndarray, lag: int = 10,
                       start_idx: int = 50) -> pd.DataFrame:
    """
    Build a loss matrix (squared prediction errors) for RF, AR1, AR2.
    Falls back to AR-only if sklearn is unavailable.
    """
    try:
        from sklearn.ensemble import RandomForestRegressor
        has_sklearn = True
    except ImportError:
        has_sklearn = False
        print("[shibo-mps] sklearn not available; using AR models only",
              file=sys.stderr)

    try:
        from statsmodels.tsa.ar_model import AutoReg
        has_statsmodels = True
    except ImportError:
        has_statsmodels = False
        print("[shibo-mps] statsmodels not available; using MA fallback",
              file=sys.stderr)

    X, y = _create_sequences(data, lag)
    n = y.shape[0]

    column_names = []
    if has_sklearn:
        column_names.append('RF')
    if has_statsmodels:
        column_names += ['AR1', 'AR2']
    else:
        column_names.append('MA')

    if not column_names:
        raise RuntimeError("Neither sklearn nor statsmodels is installed.")

    rows = []
    print(f"[shibo-mps] Building loss matrix: {n} steps, models={column_names}",
          file=sys.stderr)

    for t in range(start_idx, n):
        if t % 50 == 0:
            print(f"[shibo-mps] Step {t}/{n}", file=sys.stderr)

        errs = {}

        if has_sklearn:
            try:
                rf = RandomForestRegressor(n_estimators=50, random_state=42,
                                           max_depth=5, n_jobs=1)
                rf.fit(X[:t], y[:t])
                pred = rf.predict(X[t:t + 1])[0]
                errs['RF'] = (pred - y[t]) ** 2
            except Exception:
                errs['RF'] = np.nan

        if has_statsmodels:
            for p in (1, 2):
                key = f'AR{p}'
                train = data[:t + lag]
                try:
                    if len(train) > p + 2:
                        res  = AutoReg(train, lags=p, trend='c').fit()
                        pred = res.forecast(steps=1)[0]
                        errs[key] = (pred - y[t]) ** 2
                    else:
                        errs[key] = np.nan
                except Exception:
                    errs[key] = np.nan
        else:
            window  = min(5, t)
            ma_pred = np.mean(data[t - window:t]) if window > 0 else data[t - 1]
            errs['MA'] = (ma_pred - y[t]) ** 2

        rows.append({k: errs.get(k, np.nan) for k in column_names})

    df = pd.DataFrame(rows, columns=column_names)
    # Replace per-column NaNs with that column's mean to keep shape consistent
    for col in df.columns:
        if df[col].isna().all():
            df[col] = 1e9
        else:
            df[col] = df[col].fillna(df[col].mean())
    df = df.dropna()

    print(f"[shibo-mps] Loss matrix: {df.shape[0]} rows × {df.shape[1]} models",
          file=sys.stderr)
    return df


# ─────────────────────────────────────────────────────────────────────────────
# Main analysis entry point
# ─────────────────────────────────────────────────────────────────────────────

def run_shibo_mps_on_csv(config: dict) -> dict:
    csv_path     = config.get('csv_path', '')
    value_col    = config.get('value_col', 'value')
    alpha_bar    = float(config.get('alpha_bar', 0.2))
    gamma        = float(config.get('gamma', 0.1))
    lambda_max   = float(config.get('lambda_max', 2000.0))
    beta_search  = int(config.get('beta_search', 10))
    alpha_search = int(config.get('alpha_search', 10))
    bootstrap    = int(config.get('bootstrap', 50))
    lag          = int(config.get('lag', 10))
    label        = config.get('label', 'dashboard_analysis')

    print(f"[shibo-mps] csv={csv_path}  value_col={value_col}", file=sys.stderr)
    print(f"[shibo-mps] ᾱ={alpha_bar}  γ={gamma}  λ_max={lambda_max}",
          file=sys.stderr)

    t_start = time.time()
    orig_cwd = os.getcwd()
    tmp_dir  = None

    try:
        data = _load_series(csv_path, value_col)
        if len(data) < 60:
            raise ValueError(f"Series too short ({len(data)} points; need ≥ 60).")

        loss_df  = _build_loss_matrix(data, lag=lag, start_idx=max(20, lag + 1))
        if len(loss_df) < 30:
            raise ValueError(
                f"Loss matrix has only {len(loss_df)} rows after NaN removal; "
                "need at least 30."
            )

        start_n0 = max(20, min(100, len(loss_df) // 3))

        # MPS() writes a CSV log to cwd; use a temp dir to avoid cluttering
        tmp_dir = tempfile.mkdtemp()
        os.chdir(tmp_dir)

        print(f"[shibo-mps] Running MPS: start={start_n0}  bootstrap={bootstrap}",
              file=sys.stderr)

        # MPS() returns the DataFrame directly; we use it instead of re-reading CSV
        results = MPS(
            Loss         = loss_df,
            start        = start_n0,
            alpha_bar    = alpha_bar,
            gamma        = gamma,
            lambda_max   = lambda_max,
            beta_search  = beta_search,
            alpha_search = alpha_search,
            bootstrap    = bootstrap,
            lable        = label,
        )

        os.chdir(orig_cwd)

        elapsed = time.time() - t_start

        all_models = list(loss_df.columns)

        def set_size(col):
            return [
                len([m for m in str(v).split(',') if m.strip()])
                for v in results.get(col, [])
            ]

        def model_in_set(col, model):
            return [
                1 if model in [m.strip() for m in str(v).split(',')]
                else 0
                for v in results.get(col, [])
            ]

        # Per-model inclusion arrays: {model: [0/1, 0/1, ...]}
        mps_inclusion = {m: model_in_set('MPS', m) for m in all_models}

        # Which model was best at each step
        best_per_step = results['best_model'].tolist() if 'best_model' in results else []

        # Summary statistics per model
        model_stats = {}
        for m in all_models:
            best_count = best_per_step.count(m) if best_per_step else 0
            in_set_count = sum(mps_inclusion.get(m, []))
            model_stats[m] = {
                'pct_best':   round(100 * best_count / max(len(best_per_step), 1), 1),
                'pct_in_set': round(100 * in_set_count / max(len(results), 1), 1),
            }

        mps_sizes    = set_size('MPS')
        avg_miscov   = float(results['mis_cover_rate'].mean()) if len(results) else 0.0
        avg_set_size = float(np.mean(mps_sizes)) if mps_sizes else 0.0

        # Latest recommendation: models in the last M_t
        latest_set = [m.strip() for m in str(results['MPS'].iloc[-1]).split(',') if m.strip()] \
            if len(results) else all_models

        print(
            f"[shibo-mps] Results: {len(results)} steps, "
            f"avg miscoverage={avg_miscov:.3f}, "
            f"avg set size={avg_set_size:.1f}",
            file=sys.stderr,
        )

        return {
            'success': True,
            'data': {
                'time_steps':             results['t'].tolist(),
                'mps_miscoverage_rate':   results['mis_cover_rate'].tolist(),
                'mcs_miscoverage_rate':   results['uncal_cover_rate'].tolist(),
                'mps_set_size':           mps_sizes,
                'mcs_set_size':           set_size('uncal_MPS'),
                'alpha_t_values':         results['alpha_t'].tolist(),
                'lambda_t_values':        results['lambda_t'].tolist(),
                'models':                 all_models,
                'mps_inclusion':          mps_inclusion,
                'best_model_per_step':    best_per_step,
                'model_stats':            model_stats,
                'latest_recommendation':  latest_set,
                'implementation':         'MPS (Li & Zheng 2025) — Python bootstrap MCS',
                'total_timesteps':        len(results),
                'target_miscoverage':     alpha_bar,
                'server_execution_time':  elapsed,
            },
        }

    except Exception as exc:
        print(f"[shibo-mps] ERROR: {exc}", file=sys.stderr)
        try:
            os.chdir(orig_cwd)
        except Exception:
            pass
        return {
            'success': False,
            'error':   str(exc),
            'details': f"Bridge script error: {exc}",
        }
    finally:
        if tmp_dir:
            import shutil
            shutil.rmtree(tmp_dir, ignore_errors=True)


def main():
    try:
        if len(sys.argv) > 1:
            config = json.loads(sys.argv[1])
        else:
            raw    = sys.stdin.read().strip()
            config = json.loads(raw) if raw else {}
        result = run_shibo_mps_on_csv(config)
        print(json.dumps(result))
    except Exception as exc:
        print(json.dumps({'success': False, 'error': str(exc)}))
        sys.exit(1)


if __name__ == '__main__':
    main()
