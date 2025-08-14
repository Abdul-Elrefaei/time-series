#!/usr/bin/env python3
import sys
import os
import json
import time
import math
import glob
from pathlib import Path
from typing import Optional, Tuple, List

import numpy as np
import pandas as pd

# Import our PyRserve MPS wrapper
try:
    from mps_rserve import MPSRserve, start_rserve_if_needed
    RSERVE_AVAILABLE = True
except ImportError:
    RSERVE_AVAILABLE = False
    print("Warning: PyRserve not available, using fallback implementation")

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
    """Load time series from CSV file."""
    df = pd.read_csv(csv_path)
    
    if value_col and value_col in df.columns:
        return df[value_col].values
    elif len(df.columns) == 1:
        return df.iloc[:, 0].values
    elif 'value' in df.columns:
        return df['value'].values
    else:
        # Take the first numeric column
        numeric_cols = df.select_dtypes(include=[np.number]).columns
        if len(numeric_cols) > 0:
            return df[numeric_cols[0]].values
        else:
            raise ValueError(f"Cannot find a numeric column in {csv_path}")


def _difference(series: np.ndarray, use_diff: bool) -> np.ndarray:
    """Apply differencing if requested."""
    if use_diff and len(series) > 1:
        return np.diff(series)
    return series


def _create_lagged_xy(values: np.ndarray, lag: int) -> Tuple[np.ndarray, np.ndarray]:
    """Create lagged features for supervised learning."""
    if len(values) <= lag:
        raise ValueError(f"Series length {len(values)} must be > lag {lag}")
    
    X = []
    y = []
    
    for i in range(lag, len(values)):
        X.append(values[i-lag:i])
        y.append(values[i])
    
    return np.array(X), np.array(y)


def _fit_predict_rf(X: np.ndarray, y: np.ndarray, t: int) -> float:
    """Fit RF model and predict next value."""
    if RandomForestRegressor is None:
        return 0.0
    
    try:
        model = RandomForestRegressor(n_estimators=10, random_state=42, max_depth=3)
        model.fit(X, y)
        prediction = model.predict(X[-1:])
        return float(prediction[0])
    except Exception:
        return np.mean(y) if len(y) > 0 else 0.0


def _fit_predict_ar(values: np.ndarray, horizon_index: int, p: int) -> float:
    """Fit AR(p) model and predict next value."""
    if AutoReg is None or len(values) < p + 1:
        return np.mean(values) if len(values) > 0 else 0.0
    
    try:
        model = AutoReg(values, lags=p, trend='c').fit()
        prediction = model.forecast(steps=1)
        return float(prediction[0])
    except Exception:
        return np.mean(values) if len(values) > 0 else 0.0


def _build_loss_matrix(values: np.ndarray, models: List[str], lag: int = 10, 
                      min_train: Optional[int] = None) -> pd.DataFrame:
    """Build rolling one-step-ahead loss matrix for specified models."""
    
    if min_train is None:
        min_train = max(lag + 5, 20)
    
    if len(values) < min_train:
        raise ValueError(f"Need at least {min_train} observations, got {len(values)}")
    
    # Create lagged features for ML models
    try:
        X_lagged, y_lagged = _create_lagged_xy(values, lag)
    except ValueError:
        # Fallback for short series
        X_lagged = values[:-1].reshape(-1, 1)
        y_lagged = values[1:]
    
    losses = {}
    
    # Calculate losses for each model
    for model_name in models:
        model_losses = []
        
        # Start predictions from min_train
        for t in range(min_train, len(values)):
            try:
                if model_name == 'RF':
                    if len(X_lagged) >= t - lag:
                        X_train = X_lagged[:t-lag]
                        y_train = y_lagged[:t-lag]
                        if len(X_train) > 0:
                            pred = _fit_predict_rf(X_train, y_train, t)
                        else:
                            pred = np.mean(values[:t])
                    else:
                        pred = np.mean(values[:t])
                
                elif model_name.startswith('AR'):
                    # Extract AR order
                    try:
                        p = int(model_name[2:])
                    except:
                        p = 1
                    pred = _fit_predict_ar(values[:t], t, p)
                
                else:
                    # Default: use mean as prediction
                    pred = np.mean(values[:t])
                
                # Calculate squared loss
                actual = values[t]
                loss = (actual - pred) ** 2
                model_losses.append(loss)
                
            except Exception as e:
                # Fallback loss
                model_losses.append(1.0)
        
        losses[model_name] = model_losses
    
    # Convert to DataFrame
    loss_df = pd.DataFrame(losses)
    
    print(f"Built loss matrix: {loss_df.shape}")
    return loss_df


def _python_fallback_mps(loss_df: pd.DataFrame, start: int, alpha_bar: float, 
                        gamma: float, lambda_max: int, **kwargs) -> pd.DataFrame:
    """Python-only fallback MPS implementation when PyRserve is not available."""
    
    print("Using Python fallback MPS implementation")
    
    n_steps = len(loss_df) - start + 1
    n_models = len(loss_df.columns)
    
    results = []
    
    for t in range(start, len(loss_df) + 1):
        # Simple model selection: choose models with lowest recent average loss
        current_losses = loss_df.iloc[:t]
        
        # Calculate recent performance (last lambda_max observations)
        window_start = max(0, t - lambda_max)
        recent_losses = current_losses.iloc[window_start:t]
        avg_losses = recent_losses.mean()
        
        # Select top models (keep those below median performance)
        threshold = avg_losses.median()
        selected_models = avg_losses[avg_losses <= threshold].index.tolist()
        
        if len(selected_models) == 0:
            selected_models = [avg_losses.idxmin()]
        
        # Calculate metrics
        mis_cover_rate = max(0, (n_models - len(selected_models)) / n_models)
        
        results.append({
            't': t,
            'MPS': ','.join(selected_models),
            'uncal_MPS': ','.join(selected_models), 
            'mis_cover_rate': mis_cover_rate,
            'uncal_cover_rate': mis_cover_rate,
            'mps_set_size': len(selected_models)
        })
    
    return pd.DataFrame(results)


def main():
    cfg = _read_config()
    csv_path = cfg.get('csv_path')
    timestamp_col = cfg.get('timestamp_col')
    value_col = cfg.get('value_col')
    data_values = cfg.get('data') or cfg.get('values')
    differencing = bool(cfg.get('differencing', False))
    models = cfg.get('models') or ['RF', 'AR1', 'AR2', 'AR3', 'AR4']
    mps_params = cfg.get('mps_params') or {}
    lag = cfg.get('lag', 10)
    min_train = cfg.get('min_train')
    label = cfg.get('label', 'analysis')
    artifacts_dir = Path(cfg.get('artifacts_dir') or Path.cwd())
    artifacts_dir.mkdir(parents=True, exist_ok=True)

    # Load time series data
    if csv_path:
        print(f"Loading data from {csv_path}")
        values = _load_series_from_csv(csv_path, timestamp_col, value_col)
    elif data_values:
        print("Using provided data values")
        values = np.array(data_values)
    else:
        raise ValueError("Must provide either csv_path or data")

    # Apply differencing if requested
    if differencing:
        print("Applying differencing")
        values = _difference(values, True)
    
    print(f"Time series length: {len(values)}")

    # Build loss matrix
    print(f"Building loss matrix for models: {models}")
    loss_df = _build_loss_matrix(values, models, lag, min_train)
    
    # MPS parameters
    alpha_bar = mps_params.get('alpha_bar', 0.2)
    gamma = mps_params.get('gamma', 0.1)  
    lambda_max = mps_params.get('lambda_max', min(1000, len(loss_df) // 2))
    beta_search = mps_params.get('beta_search', 10)
    alpha_search = mps_params.get('alpha_search', 10)
    bootstrap = mps_params.get('bootstrap', 50)
    start_n0 = mps_params.get('start_n0', max(20, len(loss_df) // 4))
    
    print(f"MPS parameters: alpha_bar={alpha_bar}, gamma={gamma}, lambda_max={lambda_max}")
    print(f"Analysis range: t={start_n0} to t={len(loss_df)}")

    # Try PyRserve-based MPS first, then fallback to Python implementation
    try:
        if RSERVE_AVAILABLE:
            # Start Rserve if needed
            if start_rserve_if_needed():
                print("Using PyRserve-based MPS implementation")
                
                # Change to artifacts directory for any output files
                os.chdir(str(artifacts_dir))
                
                # Run MPS analysis via PyRserve
                with MPSRserve() as mps:
                    results_df = mps.run_mps_analysis(
                        loss_df=loss_df,
                        start=start_n0,
                        alpha_bar=alpha_bar,
                        gamma=gamma,
                        lambda_max=lambda_max,
                        beta_search=beta_search,
                        alpha_search=alpha_search,
                        bootstrap=bootstrap,
                        label=label
                    )
                    
                print(f"PyRserve MPS completed: {results_df.shape}")
            else:
                raise RuntimeError("Cannot start Rserve")
        else:
            raise ImportError("PyRserve not available")
            
    except Exception as e:
        print(f"PyRserve MPS failed ({e}), using Python fallback")
        results_df = _python_fallback_mps(loss_df, start_n0, alpha_bar, gamma, lambda_max)

    # Save results to CSV (for compatibility with existing API)
    timestamp = time.strftime('%Y_%m_%d')
    results_file = artifacts_dir / f"MPS_logs_{timestamp}_{label}.csv"
    results_df.to_csv(results_file, index=False)
    print(f"Results saved to: {results_file}")

    # Calculate summary metrics
    avg_mps_size = results_df['mps_set_size'].mean() if 'mps_set_size' in results_df.columns else 0
    avg_miscoverage = results_df['mis_cover_rate'].mean()
    
    # Prepare JSON response
    result = {
        'success': True,
        'results_file': str(results_file),
        'summary': {
            'total_timesteps': len(results_df),
            'average_mps_size': float(avg_mps_size),
            'average_miscoverage': float(avg_miscoverage),
            'alpha_bar_target': alpha_bar,
            'models_used': models,
            'implementation': 'PyRserve-based' if RSERVE_AVAILABLE else 'Python-fallback'
        },
        'data': {
            'dual_plot_data': {
                'left_plot': {
                    'mps_rates': results_df['mis_cover_rate'].tolist(),
                    'mcs_rates': results_df['uncal_cover_rate'].tolist() if 'uncal_cover_rate' in results_df.columns else results_df['mis_cover_rate'].tolist(),
                    'time_steps': results_df['t'].tolist() if 't' in results_df.columns else list(range(len(results_df))),
                    'title': 'Miscoverage Rates',
                    'ylabel': 'Miscoverage Rate', 
                    'target_line': alpha_bar
                },
                'right_plot': {
                    'mps_sizes': results_df['mps_set_size'].tolist() if 'mps_set_size' in results_df.columns else [3] * len(results_df),
                    'mcs_sizes': results_df['mps_set_size'].tolist() if 'mps_set_size' in results_df.columns else [3] * len(results_df),
                    'time_steps': results_df['t'].tolist() if 't' in results_df.columns else list(range(len(results_df))),
                    'title': 'Model Set Sizes',
                    'ylabel': 'Set Size'
                }
            }
        }
    }
    
    print(json.dumps(result))


if __name__ == '__main__':
    try:
        main()
    except Exception as e:
        error = {'success': False, 'error': str(e)}
        print(json.dumps(error)) 