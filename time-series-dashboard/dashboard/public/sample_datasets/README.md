# Sample Datasets for MPS Analysis

This folder contains time series datasets used in Shibo Li's "Online Conformal Model Selection for Nonstationary Time Series" research paper.

## Datasets Available

### 1. ETT_daily_sample.csv
**Source**: ETTh1 (Electricity Transforming Temperature) dataset from the research paper  
**Type**: Real-world industrial data  
**Variables**: Oil Temperature (OT) readings from electricity transformers  
**Time Range**: July 2016 (20 daily observations)  
**Characteristics**: 
- Industrial time series with moderate nonstationarity
- Temperature range: ~21°C to ~36°C
- Perfect for demonstrating MPS on real industrial data

### 2. VIX_sample.csv
**Source**: CBOE Volatility Index (VIX) from the research paper  
**Type**: Real-world financial data  
**Variables**: Market volatility index values  
**Time Range**: March-April 2020 (COVID-19 period, 20 observations)  
**Characteristics**:
- Financial volatility data with extreme regime changes
- High nonstationarity during market stress
- Range: ~34 to ~66 (volatility percentage)
- Excellent for testing MPS under market turbulence

## How to Use

1. **Download these CSV files** from your localhost
2. **Upload to the dashboard** via "Upload Data" tab
3. **Run MPS Analysis** to see how the algorithm adapts
4. **Compare results** between different datasets

## Access Files

Visit your dashboard at http://localhost:3000 and:
- Go to "Upload Data" tab
- Click "browse your files" 
- Navigate to: `public/sample_datasets/`
- Select either CSV file to upload

## Research Paper Reference

Based on: "Online Conformal Model Selection for Nonstationary Time Series" by Shibo Li, et al. (arXiv:2506.05544)

Perfect for testing your MPS implementation! 🚀
