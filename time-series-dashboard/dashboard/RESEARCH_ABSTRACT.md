# Research Abstract: Online Conformal Model Selection for Nonstationary Time Series via Model Prediction Sets (MPS)

## Abstract

This research presents a novel approach to model selection for nonstationary time series through the implementation of Model Prediction Sets (MPS), an adaptive conformal prediction framework that maintains target miscoverage control in dynamic environments. Unlike traditional fixed-threshold methods, MPS employs an online learning algorithm that continuously adjusts selection criteria based on observed model performance, addressing the fundamental challenge of maintaining prediction reliability when underlying data-generating processes change over time.

## Problem Statement

Nonstationary time series present significant challenges for model selection methods that rely on static criteria. Traditional approaches such as Akaike Information Criterion (AIC), Bayesian Information Criterion (BIC), and cross-validation (CV) often fail to maintain consistent coverage properties when applied to time series with regime changes, structural breaks, or evolving dynamics. The Model Confidence Set (MCS) procedure, while more robust, still relies on fixed significance levels that may not be optimal across different phases of nonstationarity.

## Methodology

The MPS algorithm introduces a dynamic framework that:

1. **Adaptive Threshold Control**: Implements time-varying significance levels α_t that automatically adjust based on recent miscoverage performance, targeting a user-specified miscoverage rate α̅ (typically 0.2)

2. **Online Parameter Updates**: Utilizes gradient-based learning with rate γ to update both the penalty parameter λ_t and selection threshold α_t according to:
   - λ_t = λ_{t-1} - γλ_max(α̅ - I_t)
   - Where I_t indicates whether miscoverage occurred at time t

3. **Multi-Model Framework**: Evaluates competing models across diverse classes including:
   - Autoregressive (AR) models of orders 1-5
   - Moving Average (MA) models of orders 1-5  
   - Threshold Autoregressive (TAR) models
   - Smooth Transition Autoregressive (STAR) models
   - Markov Switching Autoregressive (MSA) models
   - Neural Network (NN) architectures

4. **Conformal Prediction Integration**: Leverages the R-based MCS procedure for robust model set construction while maintaining finite-sample validity guarantees

## Data Generating Processes

The research evaluates performance across multiple nonstationary scenarios:

- **ARMA-AR Switching**: Alternating between ARMA(1,1) and AR(1) processes with 30 regime changes
- **TAR Processes**: Threshold models with regime-dependent dynamics
- **STAR Processes**: Smooth transition models with nonlinear switching
- **MSA Processes**: Markov-switching with state-dependent parameters  
- **Neural Network DGPs**: Nonlinear autoregressive networks with complex dependencies

## Technical Implementation

The system architecture integrates:

- **Python Backend**: Core MPS algorithm implementation with R interface via rpy2
- **R Statistical Computing**: MCS procedure execution for robust model set construction
- **Interactive Dashboard**: Next.js/React frontend with real-time visualization capabilities
- **Advanced Visualization**: Plotly.js charts showing miscoverage tracking, model inclusion patterns, and performance comparisons

## Key Contributions

1. **Theoretical Framework**: First implementation of adaptive conformal prediction for time series model selection with proven coverage guarantees

2. **Empirical Validation**: Comprehensive comparison demonstrating MPS superiority over fixed-threshold methods in maintaining target miscoverage rates across diverse nonstationary environments

3. **Practical Implementation**: Full-featured dashboard enabling researchers to apply MPS methodology to real-world time series datasets

4. **Methodological Innovation**: Novel combination of online learning principles with conformal prediction theory for dynamic model selection

## Results and Impact

The MPS framework demonstrates consistent achievement of target miscoverage rates (α̅ = 0.2) across all tested data-generating processes, while traditional methods show significant deviations from target levels during regime changes. The adaptive nature of MPS enables robust performance in practical applications where nonstationarity characteristics are unknown a priori.

The interactive dashboard facilitates reproducible research and enables practitioners to apply sophisticated model selection techniques without requiring deep expertise in conformal prediction theory. This democratization of advanced statistical methodology represents a significant contribution to the time series analysis community.

## Keywords

Time Series Analysis, Model Selection, Conformal Prediction, Nonstationary Processes, Online Learning, Coverage Control, Model Confidence Sets, Adaptive Algorithms

## Technical Specifications

- **Target Miscoverage**: α̅ = 0.2 (configurable)
- **Learning Rate**: γ = 0.1 (adaptive)
- **Maximum Penalty**: λ_max = 2000
- **Bootstrap Samples**: B = 100 for MCS procedure
- **Evaluation Window**: Typically 500+ observations for initialization

This research advances the state-of-the-art in time series model selection by providing a principled, adaptive framework that maintains statistical validity under nonstationarity while offering practical implementation through an intuitive dashboard interface. 