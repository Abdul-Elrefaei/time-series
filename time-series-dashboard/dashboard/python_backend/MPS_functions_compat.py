"""
Pure-Python implementation of MPS (Li & Zheng, 2025) and bootstrap MCS
(Hansen, Lunde, Nason, 2011).

No rpy2 or R required — runs on Python 3.9+ with only numpy and pandas.

Design notes
------------
* _mcs_pvalues() runs the full T_max sequential elimination once per time step
  and returns a p-value for every model.  mcs_at_alpha() then answers "which
  models survive at level alpha?" in O(k) without extra bootstrap work.
* The T_max statistic and i.i.d. bootstrap mirror what R's MCSprocedure() uses
  with statistic='Tmax', so results are statistically equivalent.
* Miscoverage at time t is computed using Loss.iloc[t] (the model that is
  actually best at step t), NOT the cumulative-mean best.  Using the
  cumulative best would be degenerate: it always has MCS p-value = 1.0 and
  is never miscovered, causing lambda_t to collapse to 0.
"""

import datetime
import numpy as np
import pandas as pd


# ──────────────────────────────────────────────────────────────────────────────
# MCS: bootstrap T_max (Hansen, Lunde, Nason 2011)
# ──────────────────────────────────────────────────────────────────────────────

def _mcs_pvalues(loss_df: pd.DataFrame, B: int = 50) -> dict:
    """
    Run sequential T_max elimination on *loss_df* with *B* bootstrap draws.

    Returns a dict {model_name: MCS_p_value}.  A model is in the MCS at
    significance level alpha iff its p-value >= alpha (Hansen et al. §3.3
    step-down correction).
    """
    models = list(loss_df.columns)
    k = len(models)
    if k == 0:
        return {}
    if k == 1:
        return {models[0]: 1.0}

    L = loss_df.values.astype(float)   # (T, k)
    T = L.shape[0]
    if T < 2:
        return {m: 1.0 for m in models}

    remaining = list(range(k))         # column indices still in play
    elim_seq = []                       # (global_col_idx, raw_p_value)

    while len(remaining) > 1:
        L_cur = L[:, remaining]        # (T, k_cur)

        # Relative losses d_{i,t} = L_{i,t} - mean_j L_{j,t}
        d     = L_cur - L_cur.mean(axis=1, keepdims=True)
        d_bar = d.mean(axis=0)         # (k_cur,)
        d_var = d.var(axis=0, ddof=1)
        d_var = np.clip(d_var, 1e-12, None)

        # Observed T_max statistic
        t_obs = np.sqrt(T) * d_bar / np.sqrt(d_var)
        worst = int(np.argmax(t_obs))
        T_obs = float(t_obs[worst])

        # Bootstrap critical distribution
        boot = np.empty(B)
        for b in range(B):
            idx    = np.random.randint(0, T, size=T)
            Lb     = L_cur[idx]
            db     = Lb - Lb.mean(axis=1, keepdims=True)
            db_bar = db.mean(axis=0) - d_bar   # center on observed mean
            db_var = db.var(axis=0, ddof=1)
            db_var = np.clip(db_var, 1e-12, None)
            boot[b] = float(np.max(np.sqrt(T) * db_bar / np.sqrt(db_var)))

        p_raw = float(np.mean(boot >= T_obs))
        elim_seq.append((remaining[worst], p_raw))
        remaining.pop(worst)

    elim_seq.append((remaining[0], 1.0))   # last model is never eliminated

    # Step-down correction: MCS p-value = running max up to and including the
    # elimination step for that model.
    mcs_p: dict = {}
    running_max = 0.0
    for global_idx, p_raw in elim_seq:
        running_max = max(running_max, p_raw)
        mcs_p[models[global_idx]] = running_max

    return mcs_p


def mcs_at_alpha(p_vals: dict, alpha: float) -> list:
    """Return models whose step-down MCS p-value >= alpha."""
    return [m for m, p in p_vals.items() if p >= alpha]


# ──────────────────────────────────────────────────────────────────────────────
# MPS: Algorithm 1 — Li & Zheng (2025), arXiv:2506.05544
# ──────────────────────────────────────────────────────────────────────────────

def MPS(Loss, start, alpha_bar, gamma, lambda_max,
        beta_search=10, alpha_search=10, T=1, B=100, bootstrap=50, lable=''):
    """
    Model Prediction Set algorithm.

    Parameters
    ----------
    Loss        : pd.DataFrame  — (n_rows x n_models) squared prediction errors.
                                  Row index is the time step.
    start       : int           — first evaluation time step (n_0 in the paper).
    alpha_bar   : float         — target long-run miscoverage rate.
    gamma       : float         — learning rate for lambda_t.
    lambda_max  : float         — upper bound on lambda_t.
    beta_search : int           — grid resolution for beta_t search.
    alpha_search: int           — grid resolution for alpha_t search.
    B           : int           — F_t history window (paper default 100).
    bootstrap   : int           — bootstrap replications for MCS.
    lable       : str           — suffix appended to the output CSV filename.

    Returns
    -------
    pd.DataFrame with columns: t, MPS, uncal_MPS, mis_cover_rate,
    uncal_cover_rate, alpha_t, lambda_t, beta_t.
    """
    file_path = (
        'MPS_logs_'
        + datetime.datetime.today().strftime('%Y_%m_%d_')
        + lable + '.csv'
    )

    K        = len(Loss)
    lambda_t = lambda_max / 2.0
    F_t      = np.full(B, alpha_bar, dtype=float)   # ring buffer for beta_t history

    rows = []

    for t in range(start, K):
        loss_t = Loss.iloc[:t]              # history BEFORE step t

        # ── The model that is actually best at the current step ───────────────
        # This is what coverage guarantees are about: M_t should contain
        # the model that turns out to be best AT TIME t (not on average).
        current_losses = Loss.iloc[t]
        best_curr      = str(current_losses.idxmin())

        # ── MCS p-values computed on historical loss data ─────────────────────
        pvs = _mcs_pvalues(loss_t, bootstrap)

        # ── Step 1: beta_t — largest alpha at which best_curr is in MCS ───────
        # beta_t measures how well the historical MCS "predicted" the current
        # winner.  If best_curr dominates historically, beta_t is high.
        # If best_curr is an upset winner, beta_t is low, signalling the need
        # for a larger prediction set.
        beta_t = 0.0
        for k in range(beta_search):
            beta_try = k / beta_search
            if best_curr not in mcs_at_alpha(pvs, beta_try):
                beta_t = max(0.0, beta_try - 1.0 / beta_search)
                break
            beta_t = beta_try

        F_t = np.roll(F_t, -1)
        F_t[-1] = beta_t

        # ── Step 2: alpha_t — minimise penalised MCS size ────────────────────
        cands = []
        for k in range(1, alpha_search + 1):
            alpha_try = k / alpha_search
            sz        = len(mcs_at_alpha(pvs, alpha_try))
            f_ind     = float(np.mean(F_t < alpha_try))
            cands.append(sz + lambda_t * (1.0 - alpha_bar) * f_ind)

        best_k  = int(np.argmin(cands)) + 1
        alpha_t = max(0.01, min(0.99, best_k / alpha_search))

        # ── Step 3: MPS and uncalibrated MCS ─────────────────────────────────
        MPS_set = mcs_at_alpha(pvs, alpha_t)
        uncal   = mcs_at_alpha(pvs, alpha_bar)

        # Ensure at least one model is always in the set
        if not MPS_set:
            MPS_set = [best_curr]
        if not uncal:
            uncal = [best_curr]

        # ── Step 4: miscoverage ───────────────────────────────────────────────
        # Coverage = best_curr is in the prediction set formed BEFORE observing t
        mis_cover   = 0 if best_curr in MPS_set else 1
        uncal_cover = 0 if best_curr in uncal   else 1

        # ── Step 5: lambda_t update ───────────────────────────────────────────
        # Increases when miscoverage > alpha_bar (need larger sets),
        # decreases when miscoverage < alpha_bar (can afford smaller sets).
        lambda_t = min(
            lambda_max,
            max(0.0, lambda_t - gamma * lambda_max * (alpha_bar - mis_cover))
        )

        rows.append({
            't':                t - start,
            'MPS':              ','.join(MPS_set),
            'uncal_MPS':        ','.join(uncal),
            'mis_cover_rate':   mis_cover,
            'uncal_cover_rate': uncal_cover,
            'alpha_t':          alpha_t,
            'lambda_t':         lambda_t,
            'beta_t':           beta_t,
            'best_model':       best_curr,
        })

    df = pd.DataFrame(rows, columns=[
        't', 'MPS', 'uncal_MPS', 'mis_cover_rate',
        'uncal_cover_rate', 'alpha_t', 'lambda_t', 'beta_t', 'best_model',
    ])
    df.to_csv(file_path, index=False)
    return df
