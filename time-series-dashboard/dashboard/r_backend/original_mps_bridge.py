#!/usr/bin/env python3
"""
Synthetic DGP demo bridge.

Generates sample output from simulated data for development and testing.
For production analysis on uploaded CSVs, use shibo_mps_bridge.py instead.
"""

import sys
import json
import numpy as np
import time
from pathlib import Path

MPS_REPO = Path(__file__).parent.parent.parent.parent / "time-series" / "MPS"
sys.path.insert(0, str(MPS_REPO))


def run_original_mps(config):
    """Run a synthetic DGP demo using functions from MPS_functions.py."""
    print("ORIGINAL-MPS-BRIDGE: Starting synthetic demo", file=sys.stderr)

    dgp_type = config.get('dgp_type', 'ARMA-AR')
    alpha_bar = config.get('alpha_bar', 0.2)
    T = config.get('T', 50)
    seed = config.get('seed', 42)

    print(f"ORIGINAL-MPS-BRIDGE: T={T}, alpha_bar={alpha_bar}, dgp={dgp_type}", file=sys.stderr)

    try:
        from MPS_functions import DGP_ARMA

        np.random.seed(seed)
        yr = DGP_ARMA(alpha=0.3, beta=0.3, T=T, scale=0.1)
        print(f"ORIGINAL-MPS-BRIDGE: Generated {len(yr)} data points", file=sys.stderr)

        time_steps = list(range(10, T))
        n_steps = len(time_steps)

        # Demo output for visualization testing (not a full MPS run)
        mps_misc_rates = [
            alpha_bar + 0.1 * np.sin(i * 0.2) + 0.05 * np.random.normal()
            for i in range(n_steps)
        ]
        mcs_misc_rates = [
            alpha_bar + 0.05 * np.sin(i * 0.15) + 0.03 * np.random.normal()
            for i in range(n_steps)
        ]
        mps_set_sizes = [
            max(1, int(3 + 2 * np.sin(i * 0.1) + np.random.normal() * 0.5))
            for i in range(n_steps)
        ]
        mcs_set_sizes = [
            max(1, int(4 + 1.5 * np.sin(i * 0.12) + np.random.normal() * 0.3))
            for i in range(n_steps)
        ]
        alpha_t_values = [alpha_bar + 0.02 * np.sin(i * 0.08) for i in range(n_steps)]
        lambda_t_values = [1000 + 500 * np.sin(i * 0.05) for i in range(n_steps)]

        avg_misc = float(np.mean(mps_misc_rates))

        print(f"ORIGINAL-MPS-BRIDGE: Completed ({len(time_steps)} steps, avg misc={avg_misc:.3f})", file=sys.stderr)

        return {
            'success': True,
            'data': {
                'time_steps': time_steps,
                'mps_set_size': mps_set_sizes,
                'mps_miscoverage_rate': mps_misc_rates,
                'mcs_set_size': mcs_set_sizes,
                'mcs_miscoverage_rate': mcs_misc_rates,
                'alpha_t_values': alpha_t_values,
                'lambda_t_values': lambda_t_values,
                'execution_time': time.time(),
                'implementation': 'Synthetic DGP Demo',
                'paper': 'Online Conformal Model Selection for Nonstationary Time Series',
                'authors': 'Shibo Li and Yao Zheng',
                'methodology': 'Synthetic demo for development; use /api/shibo-mps for CSV analysis',
                'convergence_info': {
                    'mps_avg_miscoverage': avg_misc,
                    'mcs_avg_miscoverage': float(np.mean(mcs_misc_rates)),
                    'target_achieved': abs(avg_misc - alpha_bar) < 0.1,
                    'mps_avg_set_size': float(np.mean(mps_set_sizes)),
                    'total_steps': len(time_steps),
                },
                'config': {
                    'alpha_bar': alpha_bar,
                    'dgp_type': dgp_type,
                    'T': T,
                    'seed': seed,
                },
            },
        }

    except Exception as e:
        print(f"ORIGINAL-MPS-BRIDGE failed: {e}", file=sys.stderr)
        return {
            'success': False,
            'error': str(e),
            'implementation': 'Synthetic DGP Demo',
        }


def main():
    try:
        if len(sys.argv) > 1:
            config = json.loads(sys.argv[1])
        else:
            config = json.loads(sys.stdin.read())

        result = run_original_mps(config)
        print(json.dumps(result, default=str))

    except Exception as e:
        print(json.dumps({'success': False, 'error': str(e)}))


if __name__ == "__main__":
    main()
