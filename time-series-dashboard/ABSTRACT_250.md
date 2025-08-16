# Time Series Dashboard: Model Prediction Sets for Nonstationary Data

## Abstract

I developed a web dashboard that makes advanced time series analysis accessible to researchers without programming experience. The dashboard implements Model Prediction Sets (MPS), an algorithm developed by my PI that automatically selects the best models for data that changes over time.

Traditional model selection methods like AIC, BIC, and cross-validation work well when data patterns stay consistent, but they struggle when the underlying process shifts - which happens frequently in real-world time series. MPS solves this problem by continuously adjusting its selection criteria based on recent performance, maintaining reliable predictions even during major pattern changes.

Users simply upload CSV files through drag-and-drop, and the system automatically detects data columns and runs the analysis. The dashboard tests multiple model types including autoregressive, moving average, and neural network models, then shows which ones perform best over time. Interactive charts display the raw data, model selections, error rates, and performance comparisons.

The platform combines a React frontend with Python backend processing. It uses NumPy for calculations and connects to R for additional statistical procedures. All results are visualized through interactive plots that update in real-time.

Testing demonstrates that MPS consistently maintains target error rates on changing datasets, while traditional methods show increasing errors during transitions. This tool allows researchers to analyze complex time series data without needing statistical programming skills. 