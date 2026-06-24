# Model Prediction Sets (MPS)

**Authors:** Shibo Li and Yao Zheng, University of Connecticut
**Paper:** [Online Conformal Model Selection for Nonstationary Time Series](https://arxiv.org/abs/2506.05544), arXiv:2506.05544 (2025)
**Dashboard:** Abdulrahman Elrefaei

---

## What the paper does

Most model selection methods — AIC, BIC, cross-validation — return a single model and treat it as fixed. This works reasonably well when the data-generating process is stable. When it shifts (financial regime changes, structural breaks, seasonal pattern changes), the chosen model can become badly wrong before enough evidence accumulates to switch.

MPS takes a different approach: rather than selecting one model, it maintains a *set* M_t of candidate models at each time step t. The set is guaranteed to contain the true best model with probability at least 1 - alpha_bar in the long run, where alpha_bar is a user-specified target (the paper uses 0.2).

The set size adapts to current uncertainty. When one model clearly dominates, the set shrinks to size 1. When models are competitive, the set expands to include all plausible candidates.

## Algorithm

At each time step t, the algorithm does four things:

1. **Compute a Model Confidence Set (MCS)** on the historical loss matrix using a bootstrap T_max statistic (Hansen, Lunde, Nason 2011). This gives a p-value for each model reflecting whether it is significantly worse than the best.

2. **Compute beta_t** — the largest significance level at which the current step's best model is still in the MCS. A low beta_t means the current winner is a surprise relative to history, which signals the prediction set should be larger.

3. **Choose alpha_t** by minimizing a penalized objective: set size plus a lambda_t-weighted coverage risk term. The coverage risk term uses recent beta_t values to estimate how likely a given alpha level is to cause miscoverage.

4. **Update lambda_t** using a gradient step:
   ```
   lambda_{t+1} = max(0, lambda_t - gamma * lambda_max * (alpha_bar - I_t))
   ```
   where I_t = 1 if the best model was not in M_t (miscoverage). When miscoverage is below the target, lambda decreases (tighter sets). When above, lambda increases (larger sets). This is the control loop that maintains the coverage guarantee.

## Parameters

| Parameter | Default | Description |
|---|---|---|
| alpha_bar | 0.2 | Target miscoverage rate |
| gamma | 0.1 | Lambda learning rate |
| lambda_max | 2000 | Upper bound on penalty weight |
| B (bootstrap) | 50 | Bootstrap replications for MCS |
| start (n_0) | 100 | Steps before MPS begins |

## Models compared in the dashboard

The dashboard builds a loss matrix using one-step-ahead squared prediction errors from:

- **RF** — Random Forest with 10-lag features
- **AR1** — AR(1) fitted via OLS on expanding window
- **AR2** — AR(2) fitted via OLS on expanding window

The original paper evaluates AR, MA, TAR, STAR, MSA, and neural network models on simulated data and real VIX and ETT-h1 datasets.

## Implementation notes

The dashboard uses a pure-Python implementation of the MCS procedure (no R required). The bootstrap T_max statistic is computed with numpy. Results are statistically equivalent to the R `MCSprocedure()` function used in the original paper.
