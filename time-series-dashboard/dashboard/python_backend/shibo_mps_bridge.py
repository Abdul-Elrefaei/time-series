#!/usr/bin/env python3
"""
Shibo's Original MPS Bridge Script

This script connects the dashboard to Shibo's original MPS implementation.
It takes uploaded CSV data and runs the real MPS algorithm, not a simulation.
"""

import sys
import os
import json
import pandas as pd
import numpy as np
from pathlib import Path
import tempfile
import shutil

# Add MPS research code to path (override with MPS_REPO_DIR env var)
_mps_repo = os.environ.get('MPS_REPO_DIR')
shibo_mps_path = Path(_mps_repo) if _mps_repo else Path(__file__).parent.parent.parent.parent / "time-series" / "MPS"
sys.path.insert(0, str(shibo_mps_path))

def import_mps_functions():
    """
    Selectively import only the functions we need from Shibo's MPS_functions.py
    to avoid TensorFlow import issues
    """
    # Temporarily modify the MPS_functions module to skip TensorFlow
    import importlib.util
    import types
    
    # Read the original file
    mps_file_path = shibo_mps_path / "MPS_functions.py"
    with open(mps_file_path, 'r') as f:
        content = f.read()
    
    # Comment out TensorFlow import and TensorFlow-dependent functions
    modified_content = content.replace(
        'import tensorflow as tf', 
        '# import tensorflow as tf  # Commented out for bridge compatibility'
    )
    
    # Comment out TensorFlow-dependent functions
    lines = modified_content.split('\n')
    in_tf_function = False
    modified_lines = []
    
    for line in lines:
        if line.startswith('def build_decoder_only_transformer'):
            in_tf_function = True
            modified_lines.append('# ' + line + '  # TensorFlow function - commented out')
        elif in_tf_function and line.startswith('def ') and 'transformer' not in line.lower():
            in_tf_function = False
            modified_lines.append(line)
        elif in_tf_function:
            modified_lines.append('# ' + line if line.strip() else line)
        else:
            modified_lines.append(line)
    
    modified_content = '\n'.join(modified_lines)
    
    # Create a temporary module
    spec = importlib.util.spec_from_loader("mps_functions_temp", loader=None)
    module = importlib.util.module_from_spec(spec)
    
    # Execute the modified code in the module namespace
    exec(modified_content, module.__dict__)
    
    return module

def create_loss_matrix_for_csv(csv_path: str, value_col: str = 'value', lag: int = 10, start_idx: int = 50):
    """
    Create a loss matrix from CSV data using simple models like AR(1), AR(2), etc.
    Following Shibo's approach but with simpler models for uploaded CSV data.
    """
    # Import the modified MPS functions
    mps_module = import_mps_functions()
    create_sequences = mps_module.create_sequences
    
    from sklearn.ensemble import RandomForestRegressor
    
    # Try to import statsmodels, fallback if not available
    try:
        import statsmodels.api as sm
        from statsmodels.tsa.ar_model import AutoReg
        HAS_STATSMODELS = True
    except ImportError:
        HAS_STATSMODELS = False
        print("[shibo-mps] Statsmodels not available, using simplified models", file=sys.stderr)
    
    # Load the data
    df = pd.read_csv(csv_path)
    if value_col in df.columns:
        data = df[value_col].values
    else:
        # Use first numeric column
        numeric_cols = df.select_dtypes(include=[np.number]).columns
        if len(numeric_cols) > 0:
            data = df[numeric_cols[0]].values
        else:
            raise ValueError(f"No numeric column found in CSV. Available columns: {list(df.columns)}")
    
    # Create sequences for models
    x_train, y_train = create_sequences(data.reshape((-1, 1)), lag)
    
    # Define simpler models for CSV data
    if HAS_STATSMODELS:
        column_names = ['RF', 'AR1', 'AR2']
    else:
        column_names = ['RF', 'MA']  # Moving average as fallback
        
    Loss_matrix = pd.DataFrame(columns=column_names)
    
    print(f"[shibo-mps] Creating loss matrix with {len(data)} data points", file=sys.stderr)
    print(f"[shibo-mps] Using lag={lag}, starting from index {start_idx}", file=sys.stderr)
    
    for t in range(start_idx, y_train.shape[0]):
        if t % 50 == 0:
            print(f"[shibo-mps] Processing time step {t}/{y_train.shape[0]}", file=sys.stderr)
            
        errors = []
        
        # Random Forest
        try:
            rf_model = RandomForestRegressor(n_estimators=50, random_state=42, max_depth=5)
            rf_model.fit(x_train[:t, :], y_train[:t])
            rf_pred = rf_model.predict(x_train[t:t + 1, :])[0]
            errors.append((rf_pred - y_train[t]) ** 2)
        except:
            errors.append(np.nan)
        
        if HAS_STATSMODELS:
            # AR(1) model
            try:
                ar1_data = data[:t+lag]
                if len(ar1_data) > 5:
                    ar1_model = AutoReg(ar1_data, lags=1, trend='c').fit()
                    ar1_pred = ar1_model.forecast(steps=1)[0]
                    errors.append((ar1_pred - y_train[t]) ** 2)
                else:
                    errors.append(np.nan)
            except:
                errors.append(np.nan)
                
            # AR(2) model  
            try:
                ar2_data = data[:t+lag]
                if len(ar2_data) > 10:  # Need enough data for AR(2)
                    ar2_model = AutoReg(ar2_data, lags=2, trend='c').fit()
                    ar2_pred = ar2_model.forecast(steps=1)[0]
                    errors.append((ar2_pred - y_train[t]) ** 2)
                else:
                    errors.append(np.nan)
            except:
                errors.append(np.nan)
        else:
            # Simple moving average as fallback
            try:
                ma_window = min(5, t)
                if ma_window > 0:
                    ma_pred = np.mean(data[t-ma_window:t])
                    errors.append((ma_pred - y_train[t]) ** 2)
                else:
                    errors.append(np.nan)
            except:
                errors.append(np.nan)
        
        # Add row to loss matrix
        new_row = pd.DataFrame([{k: v for (k, v) in zip(column_names, errors)}])
        Loss_matrix = pd.concat([Loss_matrix, new_row], ignore_index=True)
    
    # Remove rows with NaN values
    Loss_matrix = Loss_matrix.dropna()
    
    print(f"[shibo-mps] Loss matrix created: {Loss_matrix.shape[0]} rows, {Loss_matrix.shape[1]} models", file=sys.stderr)
    return Loss_matrix

def run_shibo_mps_on_csv(config: dict) -> dict:
    """
    Run Shibo's original MPS algorithm on uploaded CSV data
    """
    # Import the modified MPS functions
    mps_module = import_mps_functions()
    MPS = mps_module.MPS
    
    csv_path = config.get('csv_path')
    value_col = config.get('value_col', 'value')
    alpha_bar = config.get('alpha_bar', 0.2)
    gamma = config.get('gamma', 0.1)
    lambda_max = config.get('lambda_max', 2000)
    beta_search = config.get('beta_search', 10)
    alpha_search = config.get('alpha_search', 10)
    bootstrap = config.get('bootstrap', 20)
    lag = config.get('lag', 10)
    label = config.get('label', 'dashboard_analysis')
    
    print(f"[shibo-mps] SHIBO-MPS-BRIDGE: Starting analysis on {csv_path}", file=sys.stderr)
    print(f"[shibo-mps] Parameters: α̅={alpha_bar}, γ={gamma}, λ_max={lambda_max}", file=sys.stderr)
    
    try:
        # Step 1: Create loss matrix from CSV data
        print("[shibo-mps] Step 1: Creating loss matrix from CSV data", file=sys.stderr)
        Loss_matrix = create_loss_matrix_for_csv(csv_path, value_col, lag)
        
        if Loss_matrix.shape[0] < 50:
            raise ValueError(f"Not enough data points for analysis. Got {Loss_matrix.shape[0]}, need at least 50.")
        
        # Step 2: Save loss matrix temporarily
        temp_dir = tempfile.mkdtemp()
        loss_matrix_path = os.path.join(temp_dir, 'temp_loss_matrix.csv')
        Loss_matrix.to_csv(loss_matrix_path, index=False)
        
        # Step 3: Run Shibo's original MPS algorithm
        print("[shibo-mps] Step 2: Running Shibo's original MPS algorithm", file=sys.stderr)
        
        # Change to temp directory to avoid cluttering
        original_cwd = os.getcwd()
        os.chdir(temp_dir)
        
        # Use a higher start index like Shibo's original (150) but adapt to data size
        start_idx = max(100, min(150, Loss_matrix.shape[0] // 3))
        # Adjust bootstrap parameter based on available data
        adjusted_bootstrap = min(bootstrap, max(5, start_idx // 10))
        print(f"[shibo-mps] Using start index: {start_idx}, adjusted bootstrap: {adjusted_bootstrap}", file=sys.stderr)
        
        # Call Shibo's MPS function
        MPS_result = MPS(
            Loss=Loss_matrix, 
            start=start_idx, 
            alpha_bar=alpha_bar,
            gamma=gamma,
            lambda_max=lambda_max,
            beta_search=beta_search,
            alpha_search=alpha_search,
            bootstrap=adjusted_bootstrap,
            lable=label
        )
        
        # Step 4: Read the results file that MPS function creates
        result_files = [f for f in os.listdir('.') if f.startswith('MPS_logs_') and f.endswith(f'{label}.csv')]
        if not result_files:
            raise FileNotFoundError("MPS algorithm did not create expected results file")
        
        result_file = result_files[0]
        print(f"[shibo-mps] Reading results from {result_file}", file=sys.stderr)
        
        results_df = pd.read_csv(result_file)
        print(f"[shibo-mps] Results loaded: {len(results_df)} time steps", file=sys.stderr)
        
        # Step 5: Convert to dashboard format
        time_steps = results_df['t'].tolist()
        mps_miscoverage = results_df['mis_cover_rate'].tolist()
        mcs_miscoverage = results_df['uncal_cover_rate'].tolist()
        
        # Calculate set sizes (count models in MPS strings)
        def count_models_in_set(mps_str):
            if pd.isna(mps_str) or mps_str == '':
                return 0
            # MPS sets are stored as strings like "RF, AR1" or as R vectors
            try:
                if isinstance(mps_str, str):
                    # Handle R vector format like 'c("RF", "AR1")'
                    if mps_str.startswith('c('):
                        # Extract items from R vector
                        import re
                        matches = re.findall(r'"([^"]*)"', mps_str)
                        return len(matches)
                    else:
                        # Handle comma-separated format
                        return len([m.strip() for m in mps_str.split(',') if m.strip()])
                else:
                    return 1  # Single model
            except:
                return 1  # Default fallback
        
        mps_set_sizes = [count_models_in_set(mps) for mps in results_df['MPS']]
        mcs_set_sizes = [count_models_in_set(mps) for mps in results_df['uncal_MPS']]
        
        # Cleanup
        os.chdir(original_cwd)
        shutil.rmtree(temp_dir)
        
        return {
            'success': True,
            'data': {
                'time_steps': time_steps,
                'mps_miscoverage_rate': mps_miscoverage,
                'mcs_miscoverage_rate': mcs_miscoverage,
                'mps_set_size': mps_set_sizes,
                'mcs_set_size': mcs_set_sizes,
                'alpha_t_values': results_df['alpha_t'].tolist(),
                'lambda_t_values': results_df['lambda_t'].tolist(),
                'models': Loss_matrix.columns.tolist(),
                'implementation': "Shibo's Original MPS Algorithm (Python/R)",
                'total_timesteps': len(time_steps),
                'target_miscoverage': alpha_bar
            }
        }
        
    except Exception as e:
        print(f"[shibo-mps] ERROR: {str(e)}", file=sys.stderr)
        return {
            'success': False,
            'error': str(e),
            'details': f"Failed to run Shibo's MPS algorithm: {str(e)}"
        }

def main():
    try:
        # Read configuration from command line or stdin
        if len(sys.argv) > 1:
            config = json.loads(sys.argv[1])
        else:
            config_data = sys.stdin.read().strip()
            config = json.loads(config_data) if config_data else {}
        
        # Run Shibo's MPS algorithm
        result = run_shibo_mps_on_csv(config)
        
        # Output result as JSON
        print(json.dumps(result))
        
    except Exception as e:
        error_result = {
            'success': False,
            'error': str(e),
            'details': f"Bridge script error: {str(e)}"
        }
        print(json.dumps(error_result))
        sys.exit(1)

if __name__ == "__main__":
    main() 