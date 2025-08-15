# Sample Datasets for MPS Analysis

This folder contains real and synthetic time series datasets used in Shibo Li's "Online Conformal Model Selection for Nonstationary Time Series" research paper.

## Datasets Available

### 1. ETT_daily_sample.csv
**Source**: ETTh1 (Electricity Transforming Temperature) dataset from the research paper  
**Type**: Real-world industrial data  
**Variables**: Oil Temperature (OT) readings from electricity transformers  
**Time Range**: July 2016 - April 2017 (274 daily observations)  
**Characteristics**: 
- Industrial time series with seasonal patterns
- Moderate nonstationarity
- Temperature range: ~21°C to ~82°C
- Perfect for demonstrating MPS on real industrial data

### 2. VIX_sample.csv
**Source**: CBOE Volatility Index (VIX) from the research paper  
**Type**: Real-world financial data  
**Variables**: Market volatility index values  
**Time Range**: March 2020 - February 2021 (COVID-19 period)  
**Characteristics**:
- Financial volatility data with extreme regime changes
- High nonstationarity during market stress
- Range: ~19 to ~66 (volatility percentage)
- Excellent for testing MPS under market turbulence

### 3. Nonstationary_Sample.csv
**Source**: Synthetic data designed for MPS demonstration  
**Type**: Artificial nonstationary time series  
**Variables**: Simulated values with clear regime changes  
**Time Range**: January - June 2023 (181 observations)  
**Characteristics**:
- **6 distinct regimes** with clear breakpoints:
  - January: Low trend (10-18)
  - February: High plateau (25-31) 
  - March: Medium declining (17-21)
  - April: High volatile (42-48)
  - May: Medium stable (35-39)
  - June: Highest trend (52-59)
- Perfect for educational MPS demonstrations
- Clear nonstationarity for algorithm validation

## Usage in MPS Dashboard

1. **Upload any CSV** to the dashboard's "Upload Data" tab
2. **Run MPS Analysis** to see how the algorithm adapts to nonstationarity
3. **Compare results** across different datasets to understand MPS behavior

## Research Paper Reference

These datasets are based on the paper:
> "Online Conformal Model Selection for Nonstationary Time Series"  
> Authors: Shibo Li, et al.  
> arXiv:2506.05544

## Expected MPS Results

- **ETT data**: Smooth model selection with moderate set sizes
- **VIX data**: Rapid model switching during volatile periods  
- **Synthetic data**: Clear model transitions at regime boundaries

Perfect for testing your MPS implementation! 🚀 