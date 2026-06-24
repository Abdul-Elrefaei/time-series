"use client"

import React, { useState, useEffect, useMemo, useRef } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"

import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import {
  TimeSeriesChart,
  DualLinePlot,
  PerformanceComparisonChart,
  ResearchPlots,
  ModelSelectionHeatmap,
  ModelSummaryChart,
} from "@/components/PlotlyCharts"

import { Download, HelpCircle, Moon, Sun, Play, Settings, TrendingUp, BarChart3, AlertTriangle, Target, Layers, Activity, Upload, FileText, Github, BookOpen } from "lucide-react"

// Import the research MPS algorithm
import { runResearchMPS, RESEARCH_MPS_CONFIG, generateResearchDataset, ResearchMPSResult, ResearchMPSConfig } from "@/lib/research-mps-algorithm"

// Type definitions for uploaded data
interface TimeSeriesData {
  time: number
  value: number
}

// CSV parsing and validation
const parseCSV = (csvText: string) => {
  const lines = csvText.trim().split('\n')
  if (lines.length < 2) throw new Error('CSV must have at least a header and one data row')

  const headers = lines[0].split(',').map(h => h.trim().toLowerCase())
  const data: any[] = []

  // Identify the x-axis (label) and value columns
  const labelColumns = ['date', 'time', 'timestamp', 'period', 'year', 'month', 'observation_date']
  const valueColumns = ['value', 'price', 'amount', 'level', 'rate', 'count', 'ot', 'vixcls']

  // Prefer a recognised label column; fall back to first column
  const labelCol = headers.find(h => labelColumns.some(lc => h.includes(lc))) || headers[0]
  // Prefer a recognised value column; avoid re-using the label column; fall back to second column
  const valueCol =
    headers.find(h => h !== labelCol && valueColumns.some(vc => h.includes(vc))) ||
    headers.find(h => h !== labelCol) ||
    headers[1]

  const labelIndex = headers.indexOf(labelCol)
  const valueIndex = headers.indexOf(valueCol)

  if (labelIndex === -1 || valueIndex === -1) {
    throw new Error('Could not identify label and value columns')
  }

  for (let i = 1; i < lines.length; i++) {
    const row = lines[i].split(',').map(cell => cell.trim())
    if (row.length < 2) continue
    const labelStr = row[labelIndex]
    const valueStr = row[valueIndex]
    if (!labelStr || !valueStr) continue
    const value = parseFloat(valueStr)
    if (isNaN(value)) continue

    data.push({
      date: labelStr,   // used as x-axis label exactly as it appears in the CSV
      original: value,
      trend: value,
      seasonal: 0,
      remainder: 0,
      forecast: null,
      upperBound: null,
      lowerBound: null,
    })
  }

  if (data.length === 0) {
    throw new Error('No valid data rows found in CSV')
  }

  return {
    data,
    summary: {
      rows: data.length,
      dateColumn: labelCol,
      valueColumn: valueCol,
      dateRange: `${data[0].date} to ${data[data.length - 1].date}`,
    },
  }
}

// Export functionality
const exportToCSV = (data: any[], filename: string) => {
  if (data.length === 0) return
  
  const headers = Object.keys(data[0])
  const csvContent = [
    headers.join(','),
    ...data.map(row => headers.map(header => row[header]).join(','))
  ].join('\n')
  
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const link = document.createElement('a')
  const url = URL.createObjectURL(blob)
  link.setAttribute('href', url)
  link.setAttribute('download', filename)
  link.style.visibility = 'hidden'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

const exportMPSData = (mpsData: any[]) => {
  const flattenedData = mpsData.map(item => ({
    time: item.time,
    mps_set_size: item.mps_set_size,
    mcs_set_size: item.mcs_set_size,
    mps_miscoverage: item.mps_miscoverage_rate,
    mcs_miscoverage: item.mcs_miscoverage_rate,
    alpha_t: item.alpha_t_values?.[item.time] || 0.2,
    lambda_t: item.lambda_t_values?.[item.time] || 1000
  }))

  exportToCSV(flattenedData, 'mps-analysis-results.csv')
}

function TimeSeriesDashboard() {
  // Core state management
  const [isDarkMode, setIsDarkMode] = useState(false)
  const [uploadedData, setUploadedData] = useState<TimeSeriesData[] | null>(null)
  const [uploadedFileName, setUploadedFileName] = useState<string>("")
  const [timeSeriesData, setTimeSeriesData] = useState<any[]>([])
  const [realMPSData, setRealMPSData] = useState<any>(null)
  
  // MPS Configuration - Based on research paper parameters
  const [targetMiscoverage, setTargetMiscoverage] = useState(0.2) // α-bar from paper
  const [windowSize, setWindowSize] = useState(50)
  const [selectedModels, setSelectedModels] = useState<string[]>(['RF', 'AR1', 'AR2'])
  const [isLoading, setIsLoading] = useState(false)
  
  // Progress tracking for MPS analysis
  const [analysisProgress, setAnalysisProgress] = useState(0)
  const [analysisMessage, setAnalysisMessage] = useState('')
  const [liveOutput, setLiveOutput] = useState<string[]>([])
  const [showLiveOutput, setShowLiveOutput] = useState(false)

  // Ref for auto-scrolling terminal
  const terminalRef = useRef<HTMLDivElement>(null)

  // Initialize with empty state - no synthetic data
  useEffect(() => {
    // No initial data generation - wait for user uploads
    setTimeSeriesData([])
  }, [])

  // Auto-scroll terminal to bottom when new output is added
  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight
    }
  }, [liveOutput])

  // Helper function to add live output messages
  const addLiveOutput = (message: string, type: 'info' | 'success' | 'error' | 'code' = 'info') => {
    const timestamp = new Date().toLocaleTimeString()
    const prefix = type === 'code' ? '[RUN]' : type === 'success' ? '[OK]' : type === 'error' ? '[ERR]' : '[INFO]'
    setLiveOutput(prev => [...prev, `[${timestamp}] ${prefix} ${message}`])
  }

  // Clear live output
  const clearLiveOutput = () => {
    setLiveOutput([])
    setShowLiveOutput(false)
  }

  // Run MPS analysis on uploaded data using real research code
  const runMPSOnUploadedData = async () => {
    if (!uploadedData || uploadedData.length === 0) {
      alert('Please upload a CSV file first')
      return
    }

    if (uploadedData.length < 100) {
      alert('Dataset is too small for reliable MPS analysis. Please upload a dataset with at least 100 data points.')
      return
    }

    // Initialize live output
    clearLiveOutput()
    setShowLiveOutput(true)
    setIsLoading(true)
    setAnalysisProgress(0)
    setAnalysisMessage('Starting MPS analysis...')
    
    addLiveOutput('=== MPS ANALYSIS STARTED ===')
    addLiveOutput(`Dataset: ${uploadedFileName} (${uploadedData.length} data points)`)
    addLiveOutput(`Models: ${selectedModels.join(', ')}`)
    addLiveOutput(`Target miscoverage (α-bar): ${targetMiscoverage}`)

    try {
      // Step 1: Upload the file first to get a proper file path
      setAnalysisMessage('Uploading file...')
      setAnalysisProgress(20)
      addLiveOutput('Preparing data for analysis...', 'info')
      
      // Create a CSV blob from the uploaded data
      const csvContent = [
        'index,value', // Header
        ...uploadedData.map((item, index) => `${index},${item.value}`)
      ].join('\n')
      
      const csvBlob = new Blob([csvContent], { type: 'text/csv' })
      const formData = new FormData()
      formData.append('file', csvBlob, uploadedFileName || 'uploaded_data.csv')
      
      addLiveOutput('Uploading dataset to analysis backend...', 'code')
      
      const uploadResponse = await fetch('/api/upload', {
        method: 'POST',
        body: formData
      })
      
      const uploadResult = await uploadResponse.json()
      if (!uploadResult.success) {
        throw new Error(`Upload failed: ${uploadResult.error}`)
      }
      
      addLiveOutput(`File uploaded successfully: ${uploadResult.filename}`, 'success')
      
      setAnalysisMessage('Running MPS analysis with research code...')
      setAnalysisProgress(40)
      addLiveOutput('Initializing research MPS algorithm...', 'code')
      addLiveOutput('Loading candidate models (RF, AR1, AR2)...', 'code')
      addLiveOutput('Building prediction loss matrix...', 'code')
      
      // Step 2: Try Python research backend first, then CSV runner, then browser fallback
      let mpsResult: any
      let usedBackend = false
      
      try {
        addLiveOutput('Attempting MPS via Python research backend...', 'code')
        const shiboResponse = await fetch('/api/shibo-mps', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            csv_path: uploadResult.abs_path,
            value_col: 'value',
            alpha_bar: targetMiscoverage,
            gamma: 0.1,
            lambda_max: 2000,
            beta_search: 10,
            alpha_search: 10,
            bootstrap: 20,
            lag: 10,
            label: `analysis_${uploadResult.dataset_id}`
          })
        })
        
        mpsResult = await shiboResponse.json()
        if (mpsResult.success) {
          usedBackend = true
          addLiveOutput('Using Li & Zheng MPS implementation (Python)', 'success')
        } else {
          throw new Error(mpsResult.error || 'Research MPS backend failed')
        }
      } catch (shiboError) {
        addLiveOutput(`Research MPS backend unavailable: ${shiboError}`, 'error')
        addLiveOutput('Falling back to CSV-based Python backend...', 'info')
        
        try {
          addLiveOutput('Attempting to use CSV Python backend...', 'code')
          const mpsResponse = await fetch('/api/mps', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              csv_path: uploadResult.abs_path,
              timestamp_col: 'index',
              value_col: 'value',
              differencing: false,
              models: selectedModels,
              mps_params: {
                alpha_bar: targetMiscoverage,
                gamma: 0.1,
                lambda_max: 2000,
                beta_search: 10,
                alpha_search: 10,
                bootstrap: 20,
                start_n0: Math.max(50, Math.floor(uploadedData.length * 0.1)),
                window_size: windowSize
              },
              lag: 10,
              label: `analysis_${uploadResult.dataset_id}`
            })
          })
          
          mpsResult = await mpsResponse.json()
          if (mpsResult.success) {
            usedBackend = true
            addLiveOutput('Using Python backend implementation', 'success')
          } else {
            throw new Error(mpsResult.error || 'Backend failed')
          }
        } catch (backendError) {
          addLiveOutput(`Backend unavailable: ${backendError}`, 'error')
          addLiveOutput('Falling back to browser-based algorithm...', 'info')
          
          // Use browser-based research MPS algorithm
          setAnalysisMessage('Running browser-based research MPS...')
          addLiveOutput('Initializing TypeScript research implementation...', 'code')
          
          const timeSeries = uploadedData.map(d => d.value)
          const config: ResearchMPSConfig = {
            ...RESEARCH_MPS_CONFIG,
            alpha_bar: targetMiscoverage,
            start: Math.max(50, Math.floor(timeSeries.length * 0.1))
          }
          
          addLiveOutput('Building loss matrix for model comparison...', 'code')
          addLiveOutput('Computing one-step-ahead predictions...', 'code')
          
          setAnalysisProgress(60)
          addLiveOutput('Running Model Confidence Set (MCS) procedure...', 'code')
          addLiveOutput('Applying conformal prediction framework...', 'code')
          
          const researchResults = runResearchMPS(timeSeries, config)
          
          setAnalysisProgress(80)
          setAnalysisMessage('Processing results...')
          addLiveOutput('Updating adaptive parameters (α_t, λ_t)...', 'code')
          addLiveOutput('Computing miscoverage rates...', 'code')
          
          // Convert research results to expected format
          mpsResult = {
            success: true,
            data: {
              time_steps: researchResults.map(r => r.t),
              mps_set_size: researchResults.map(r => r.MPS.length),
              mcs_set_size: researchResults.map(r => r.uncal_MPS.length),
              mps_miscoverage_rate: researchResults.map(r => r.mis_cover_rate),
              mcs_miscoverage_rate: researchResults.map(r => r.uncal_cover_rate),
              alpha_t_values: researchResults.map(r => r.alpha_t),
              lambda_t_values: researchResults.map(r => r.lambda_t),
              models: ['AR1', 'AR2', 'AR3', 'AR4', 'AR5', 'MA1', 'MA2', 'MA3', 'MA4', 'MA5'],
              implementation: 'MPS (Browser TypeScript fallback)',
              server_execution_time: 0
            }
          }
          
          addLiveOutput('Browser-based algorithm completed', 'success')
        }
      }
      
      // Validate results
      if (!mpsResult.success) {
        let errorMessage = mpsResult.error || 'Unknown error occurred'
        
        if (errorMessage.includes('NaN')) {
          errorMessage = 'Dataset contains invalid values (NaN). Please clean your data before analysis.'
        } else if (errorMessage.includes('No columns to parse')) {
          errorMessage = 'Dataset is too small or contains insufficient data for analysis.'
        } else if (errorMessage.includes('Input y contains')) {
          errorMessage = 'Dataset contains invalid values. Please check for missing or non-numeric data.'
        } else if (errorMessage.includes('Failed to start')) {
          errorMessage = 'Analysis backend is not available. Please try again in a moment.'
        }
        
        addLiveOutput(`Analysis failed: ${errorMessage}`, 'error')
        throw new Error(`MPS analysis failed: ${errorMessage}`)
      }
      
      setAnalysisProgress(100)
      setAnalysisMessage('Analysis complete!')
      addLiveOutput('Parsing analysis results...', 'info')
      
      // Step 3: Process and display results from real MPS analysis
      const mpsData = mpsResult.data
      
      if (!mpsData || !mpsData.time_steps || mpsData.time_steps.length === 0) {
        addLiveOutput('No results returned from analysis', 'error')
        throw new Error('MPS analysis completed but returned no results. Dataset may be too small or contain insufficient variation.')
      }
      
      addLiveOutput(`Analysis completed: ${mpsData.time_steps.length} time steps processed`, 'success')
      addLiveOutput(`Implementation: ${mpsResult.data?.implementation}`, 'info')
      addLiveOutput(`Execution time: ${(mpsResult.data?.server_execution_time || 0).toFixed(1)}s`, 'info')
      
      // Create MPS data with results from our backend
      const processedMPSData = {
        dual_plot_data: {
          left_plot: {
            title: 'MPS vs MCS Miscoverage Rates',
            mps_rates: mpsData.mps_miscoverage_rate || [],
            mcs_rates: mpsData.mcs_miscoverage_rate || [],
            time_steps: mpsData.time_steps || [],
            target_line: targetMiscoverage,
            ylabel: 'Miscoverage Rate'
          },
          right_plot: {
            title: 'MPS vs MCS Model Set Sizes',
            mps_sizes: mpsData.mps_set_size || [],
            mcs_sizes: mpsData.mcs_set_size || [],
            time_steps: mpsData.time_steps || [],
            ylabel: 'Set Size (Number of Models)'
          }
        },
        // Pass full raw data for the model-level charts
        raw_mps_data: mpsData,
        metadata: {
          implementation: mpsResult.data?.implementation || 'MPS via Python backend',
          total_time_steps: mpsData.time_steps?.length || 0,
          target_miscoverage: targetMiscoverage,
          models_used: mpsResult.data?.models || [],
          execution_time: mpsResult.data?.server_execution_time || 0,
          latest_recommendation: mpsData.latest_recommendation || [],
          model_stats: mpsData.model_stats || {}
        }
      }
      
      setRealMPSData(processedMPSData)
      addLiveOutput('=== MPS ANALYSIS COMPLETED SUCCESSFULLY ===', 'success')
      addLiveOutput('Results ready for visualization in MPS Analysis tab', 'info')
    } catch (error) {
      console.error('[MPS] Analysis error:', error)
      setAnalysisMessage(`Analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
      addLiveOutput(`FATAL ERROR: ${error instanceof Error ? error.message : 'Unknown error'}`, 'error')
      
      // Show user-friendly error message
      const errorMsg = error instanceof Error ? error.message : 'Unknown error occurred'
      alert(`MPS Analysis Failed:\n\n${errorMsg}\n\nTips:\n• Ensure your dataset has at least 100 data points\n• Check for missing or invalid values\n• Try with a different dataset if the problem persists`)
    } finally {
      setIsLoading(false)
      setTimeout(() => {
        setAnalysisProgress(0)
        setAnalysisMessage('')
      }, 3000)
    }
  }

  // File upload handler - supports CSV data like ETTh1, VIX from research paper
  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement> | React.DragEvent<HTMLDivElement>) => {
    const file = 'dataTransfer' in event ? event.dataTransfer.files?.[0] : event.target.files?.[0]
    if (!file) return
    
    setUploadedFileName(file.name)
    
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const csvText = e.target?.result as string
        const result = parseCSV(csvText)
        
        // Transform to match timeSeriesData structure for display
        const transformedData = result.data.map((item: any) => ({
          date: item.date,
          original: item.original,
          trend: item.trend,
          seasonal: item.seasonal,
          remainder: item.remainder,
          forecast: null,
          upperBound: null,
          lowerBound: null,
        }))
        
        // Update timeSeriesData for display immediately
        setTimeSeriesData(transformedData)
        
        // Set uploadedData in TimeSeriesData format for MPS analysis
        const mpsData: TimeSeriesData[] = result.data.map((item, index) => ({
          time: index,
          value: item.original
        }))
        setUploadedData(mpsData)
      } catch (error) {
        console.error(`Error parsing CSV: ${error instanceof Error ? error.message : 'Unknown error'}`)
        setUploadedData(null)
        alert(`Error parsing CSV: ${error instanceof Error ? error.message : 'Unknown error'}`)
      }
    }
    reader.readAsText(file)
  }

  // Calculate basic statistics for uploaded data
  const dataStats = useMemo(() => {
    if (timeSeriesData.length === 0) {
      return { mean: 0, std: 0, min: 0, max: 0, count: 0 }
    }
    
    const values = timeSeriesData.map(d => d.original)
    const mean = values.reduce((a, b) => a + b, 0) / values.length
    const variance = values.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / values.length
    const std = Math.sqrt(variance)
    const min = Math.min(...values)
    const max = Math.max(...values)
    
    return { mean, std, min, max, count: values.length }
  }, [timeSeriesData])

  return (
    <div className={`min-h-screen ${isDarkMode ? 'dark bg-gray-900 text-white' : 'bg-background text-foreground'}`}>
      <div className="flex">
        {/* Sidebar */}
        <div className="w-64 bg-muted/30 p-6 space-y-6 border-r h-screen overflow-y-auto">
          <div className="space-y-4">
            <h3 className="text-lg font-bold text-foreground">MPS Analysis Dashboard</h3>
            <p className="text-xs text-muted-foreground">Li & Zheng (2025) MPS implementation</p>
          </div>

          <div className="space-y-4">
            <h3 className="text-sm font-medium text-foreground">Dataset Info</h3>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Data Points:</span>
                <span className="text-foreground">{dataStats.count}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Status:</span>
                <span className="text-foreground">{uploadedData ? 'Uploaded Data' : 'No Data'}</span>
              </div>
              {uploadedFileName && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">File:</span>
                  <span className="text-foreground text-xs">{uploadedFileName.slice(0, 15)}</span>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="text-sm font-medium text-foreground">Statistics</h3>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Mean:</span>
                <span className="font-mono text-foreground">{dataStats.mean.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Std Dev:</span>
                <span className="font-mono text-foreground">{dataStats.std.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Min/Max:</span>
                <span className="font-mono text-foreground">{dataStats.min.toFixed(1)} / {dataStats.max.toFixed(1)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 p-8">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h1 className="text-3xl font-bold tracking-tight">MPS Analysis Dashboard</h1>
              <p className="text-muted-foreground">Upload time series data and run MPS analysis (Li & Zheng, 2025)</p>
            </div>
            <div className="flex items-center space-x-2">
              <Sun className="h-4 w-4" />
              <Switch
                checked={isDarkMode}
                onCheckedChange={setIsDarkMode}
              />
              <Moon className="h-4 w-4" />
            </div>
          </div>

          <Tabs defaultValue="upload" className="space-y-6">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="upload" className="flex items-center space-x-2">
                <Upload className="w-4 h-4" />
                <span>Upload Data</span>
              </TabsTrigger>
              <TabsTrigger value="data" className="flex items-center space-x-2">
                <BarChart3 className="w-4 h-4" />
                <span>Raw Data</span>
              </TabsTrigger>
              <TabsTrigger value="mps" className="flex items-center space-x-2">
                <Target className="w-4 h-4" />
                <span>MPS Analysis</span>
              </TabsTrigger>
              <TabsTrigger value="insights" className="flex items-center space-x-2">
                <TrendingUp className="w-4 h-4" />
                <span>Results</span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="upload" className="space-y-6">
              <div className="max-w-4xl mx-auto space-y-6">
                <div>
                  <h2 className="text-2xl font-bold text-foreground">Upload Your Data</h2>
                  <p className="text-muted-foreground">Upload a CSV file with your time series data for MPS analysis (ETTh1, VIX, or custom data)</p>
                </div>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Upload className="w-5 h-5" />
                      CSV File Upload
                    </CardTitle>
                    <CardDescription>
                      Supported formats: CSV files with date and value columns (ETTh1, VIX, or custom data)
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div 
                      className="border-2 border-dashed border-muted-foreground/20 rounded-lg p-8 text-center hover:border-muted-foreground/40 transition-colors cursor-pointer"
                      onClick={() => document.getElementById('file-upload-main')?.click()}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={handleFileUpload}
                    >
                      <Upload className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                      <div className="space-y-2">
                        <p className="text-lg font-medium text-foreground">Drop CSV file here</p>
                        <p className="text-sm text-muted-foreground">or click to browse your files</p>
                      </div>
                      <input
                        id="file-upload-main"
                        type="file"
                        accept=".csv"
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                    </div>

                    {uploadedData && (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-medium">Data loaded successfully!</p>
                            <p className="text-xs text-muted-foreground">{dataStats.count} data points ready for analysis</p>
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="target-miscoverage">Target Miscoverage Rate (α-bar)</Label>
                            <div className="flex items-center space-x-4">
                              <Slider
                                id="target-miscoverage"
                                min={0.05}
                                max={0.5}
                                step={0.05}
                                value={[targetMiscoverage]}
                                onValueChange={(value) => setTargetMiscoverage(value[0])}
                                className="flex-1"
                              />
                              <span className="text-sm font-medium w-12">{targetMiscoverage.toFixed(2)}</span>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <Label>Models for Analysis</Label>
                          <div className="flex flex-wrap gap-2">
                            {['RF', 'AR1', 'AR2', 'AR3', 'AR4'].map(model => (
                              <Badge 
                                key={model}
                                variant={selectedModels.includes(model) ? "default" : "outline"}
                                className="cursor-pointer"
                                onClick={() => {
                                  setSelectedModels(prev => 
                                    prev.includes(model) 
                                      ? prev.filter(m => m !== model)
                                      : [...prev, model]
                                  )
                                }}
                              >
                                {model}
                              </Badge>
                            ))}
                          </div>
                        </div>

                        <Button
                          onClick={runMPSOnUploadedData}
                          disabled={isLoading || selectedModels.length === 0}
                          className="w-full"
                          size="lg"
                        >
                          {isLoading ? (
                            <div className="flex items-center space-x-2">
                              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                              <span>{analysisMessage}</span>
                              <span>({analysisProgress}%)</span>
                            </div>
                          ) : (
                            <div className="flex items-center space-x-2">
                              <Play className="w-4 h-4" />
                              <span>Run MPS Analysis</span>
                            </div>
                          )}
                        </Button>
                        
                        {/* Terminal Toggle Button */}
                        {(liveOutput.length > 0 || isLoading) && (
                          <div className="flex justify-center mt-4">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setShowLiveOutput(!showLiveOutput)}
                              className="flex items-center space-x-2"
                            >
                              <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                              <span>{showLiveOutput ? 'Hide' : 'Show'} Live Output</span>
                            </Button>
                          </div>
                        )}
                        
                        {/* Live Terminal Output */}
                        {showLiveOutput && (
                          <Card className="mt-4">
                            <CardHeader className="pb-3">
                              <div className="flex items-center justify-between">
                                <CardTitle className="text-sm font-medium flex items-center gap-2">
                                  <div className={`w-3 h-3 rounded-full ${isLoading ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`}></div>
                                  Live Analysis Output
                                  {isLoading && <span className="text-xs text-green-600">(Running)</span>}
                                </CardTitle>
                                <div className="flex space-x-2">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                      if (terminalRef.current) {
                                        terminalRef.current.scrollTop = terminalRef.current.scrollHeight
                                      }
                                    }}
                                  >
                                    ↓ Bottom
                                  </Button>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={clearLiveOutput}
                                    disabled={isLoading}
                                  >
                                    Clear
                                  </Button>
                                </div>
                              </div>
                              <CardDescription className="text-xs">
                                Real-time progress from the MPS research implementation
                              </CardDescription>
                            </CardHeader>
                            <CardContent className="pt-0">
                              <div 
                                ref={terminalRef}
                                className="bg-gray-900 text-green-400 rounded-lg p-4 max-h-96 overflow-y-auto font-mono text-xs leading-relaxed border-2 border-gray-700"
                              >
                                {liveOutput.length === 0 ? (
                                  <div className="text-gray-500 italic">Waiting for analysis to start...</div>
                                ) : (
                                  liveOutput.map((line, index) => (
                                    <div 
                                      key={index} 
                                      className={`mb-1 ${
                                        line.includes('[OK]') ? 'text-green-300' :
                                        line.includes('[ERR]') ? 'text-red-400' :
                                        line.includes('[RUN]') ? 'text-blue-300' :
                                        line.includes('[INFO]') ? 'text-yellow-300' :
                                        'text-green-400'
                                      }`}
                                    >
                                      {line}
                                    </div>
                                  ))
                                )}
                                {isLoading && (
                                  <div className="flex items-center space-x-2 text-blue-300 mt-2">
                                    <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce"></div>
                                    <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{animationDelay: '0.1s'}}></div>
                                    <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{animationDelay: '0.2s'}}></div>
                                    <span className="ml-2">Analysis in progress...</span>
                                  </div>
                                )}
                              </div>
                              
                              {/* Progress bar inside terminal */}
                              {isLoading && analysisProgress > 0 && (
                                <div className="mt-3 p-3 bg-gray-100 dark:bg-gray-800 rounded-lg">
                                  <div className="flex justify-between text-xs mb-2">
                                    <span className="text-muted-foreground">Analysis Progress</span>
                                    <span className="font-medium">{analysisProgress}%</span>
                                  </div>
                                  <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                                    <div 
                                      className="bg-blue-600 h-2 rounded-full transition-all duration-500 ease-out"
                                      style={{ width: `${analysisProgress}%` }}
                                    ></div>
                                  </div>
                                  <div className="text-xs text-muted-foreground mt-2">
                                    {analysisMessage}
                                  </div>
                                </div>
                              )}
                            </CardContent>
                          </Card>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="data" className="space-y-6">
              {timeSeriesData.length > 0 ? (
                <Card>
                  <CardHeader>
                    <CardTitle>Uploaded Time Series Data</CardTitle>
                    <CardDescription>
                      {dataStats.count} data points from {uploadedFileName}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <TimeSeriesChart data={timeSeriesData} />
                  </CardContent>
                </Card>
              ) : (
                <Card>
                  <CardContent className="py-16 text-center">
                    <FileText className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
                    <h3 className="text-lg font-medium mb-2">No Data Uploaded</h3>
                    <p className="text-muted-foreground mb-4">Upload a CSV file to view your time series data</p>
                    <Button onClick={() => {
                      const uploadTab = document.querySelector('[value="upload"]') as HTMLElement
                      uploadTab?.click()
                    }}>
                      Go to Upload
                    </Button>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="mps" className="space-y-4">
              {!uploadedData ? (
                <Card>
                  <CardContent className="py-16 text-center">
                    <Target className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
                    <h3 className="text-lg font-medium mb-2">Ready for MPS Analysis</h3>
                    <p className="text-muted-foreground mb-4">Upload time series data to run MPS analysis</p>
                    <Button onClick={() => {
                      const uploadTab = document.querySelector('[value="upload"]') as HTMLElement
                      uploadTab?.click()
                    }}>
                      Upload Data First
                    </Button>
                  </CardContent>
                </Card>
              ) : !realMPSData ? (
                <Card>
                  <CardContent className="py-16 text-center">
                    <Play className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
                    <h3 className="text-lg font-medium mb-2">Run MPS Analysis</h3>
                    <p className="text-muted-foreground mb-4">Click "Run MPS Analysis" in the Upload tab to start</p>
                    <Button onClick={() => {
                      const uploadTab = document.querySelector('[value="upload"]') as HTMLElement
                      uploadTab?.click()
                    }}>
                      Go to Upload Tab
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-6">

                  {/* Recommendation card — the main answer */}
                  <Card className="border-blue-200 bg-blue-50">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-blue-900 flex items-center gap-2">
                        <Target className="w-5 h-5" />
                        Current Model Recommendation
                      </CardTitle>
                      <CardDescription className="text-blue-700">
                        The models MPS selects as the best candidates right now, based on the most recent time window
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="flex flex-wrap gap-3 mb-4">
                        {(realMPSData.metadata?.latest_recommendation || []).length > 0
                          ? (realMPSData.metadata.latest_recommendation as string[]).map((m: string) => (
                              <Badge key={m} className="text-base px-4 py-2 bg-blue-600 hover:bg-blue-600">
                                {m}
                              </Badge>
                            ))
                          : <span className="text-muted-foreground text-sm">No recommendation available</span>
                        }
                      </div>
                      <p className="text-xs text-blue-700">
                        {(realMPSData.metadata?.latest_recommendation || []).length === 1
                          ? "The algorithm is confident: one model dominates. Use it."
                          : (realMPSData.metadata?.latest_recommendation || []).length > 1
                          ? "The algorithm is uncertain between these models — the data is in a regime where no single model clearly dominates. Consider an ensemble."
                          : ""}
                      </p>
                    </CardContent>
                  </Card>

                  {/* Which models were best and how often */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <ModelSummaryChart data={realMPSData} />

                    {/* Model stats table */}
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-sm">Model Statistics</CardTitle>
                        <CardDescription className="text-xs">
                          How often each model was the true best vs. selected by MPS
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-3">
                          {Object.entries(realMPSData.metadata?.model_stats || {}).map(([model, stats]: [string, any]) => (
                            <div key={model} className="space-y-1">
                              <div className="flex justify-between text-sm">
                                <span className="font-medium">{model}</span>
                                <span className="text-muted-foreground text-xs">
                                  Best {stats.pct_best}% · In set {stats.pct_in_set}%
                                </span>
                              </div>
                              <div className="flex gap-1">
                                <div className="flex-1 bg-gray-100 rounded h-2 overflow-hidden">
                                  <div className="bg-orange-400 h-2 rounded" style={{ width: `${stats.pct_best}%` }} />
                                </div>
                                <div className="flex-1 bg-gray-100 rounded h-2 overflow-hidden">
                                  <div className="bg-blue-500 h-2 rounded" style={{ width: `${stats.pct_in_set}%` }} />
                                </div>
                              </div>
                              <div className="flex gap-1 text-xs text-muted-foreground">
                                <span className="flex-1 text-center">orange = best</span>
                                <span className="flex-1 text-center">blue = in M_t</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Model selection heatmap */}
                  <ModelSelectionHeatmap data={realMPSData} />

                  {/* Miscoverage + set size */}
                  <Card>
                    <CardHeader>
                      <CardTitle>Miscoverage Rate & Set Size Over Time</CardTitle>
                      <CardDescription>
                        {realMPSData.metadata?.implementation} · {realMPSData.metadata?.total_time_steps} steps · {(realMPSData.metadata?.execution_time || 0).toFixed(1)}s
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <ResearchPlots 
                        data={realMPSData} 
                        title="MPS Analysis Results"
                        alphaBar={targetMiscoverage}
                      />
                    </CardContent>
                  </Card>

                </div>
              )}
            </TabsContent>

            <TabsContent value="insights" className="space-y-6">
              {realMPSData ? (
                <div className="space-y-6">
                  <Card>
                    <CardHeader>
                      <CardTitle>Analysis Summary</CardTitle>
                      <CardDescription>Key metrics from MPS analysis</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="text-center">
                          <div className="text-2xl font-bold text-primary">{realMPSData.metadata?.total_time_steps || 0}</div>
                          <div className="text-sm text-muted-foreground">Time Steps</div>
                        </div>
                        <div className="text-center">
                          <div className="text-2xl font-bold text-primary">{realMPSData.metadata?.target_miscoverage || 0.2}</div>
                          <div className="text-sm text-muted-foreground">Target α-bar</div>
                        </div>
                        <div className="text-center">
                          <div className="text-2xl font-bold text-primary">{(realMPSData.metadata?.execution_time || 0).toFixed(1)}s</div>
                          <div className="text-sm text-muted-foreground">Execution Time</div>
                        </div>
                        <div className="text-center">
                          <div className="text-2xl font-bold text-primary">{realMPSData.metadata?.models_used?.length || 0}</div>
                          <div className="text-sm text-muted-foreground">Models Used</div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between">
                      <div>
                        <CardTitle>Export Results</CardTitle>
                        <CardDescription>Download analysis results for further research</CardDescription>
                      </div>
                      <Button 
                        onClick={() => exportMPSData(realMPSData.dual_plot_data?.left_plot?.time_steps?.map((t: number, i: number) => ({
                          time: t,
                          mps_set_size: realMPSData.dual_plot_data?.right_plot?.mps_sizes?.[i] || 0,
                          mcs_set_size: realMPSData.dual_plot_data?.right_plot?.mcs_sizes?.[i] || 0,
                          mps_miscoverage_rate: realMPSData.dual_plot_data?.left_plot?.mps_rates?.[i] || 0,
                          mcs_miscoverage_rate: realMPSData.dual_plot_data?.left_plot?.mcs_rates?.[i] || 0
                        })) || [])}
                        variant="outline"
                      >
                        <Download className="w-4 h-4 mr-2" />
                        Download CSV
                      </Button>
                    </CardHeader>
                  </Card>
                </div>
              ) : (
                <Card>
                  <CardContent className="py-16 text-center">
                    <AlertTriangle className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
                    <h3 className="text-lg font-medium mb-2">No Analysis Results</h3>
                    <p className="text-muted-foreground mb-4">Run MPS analysis to see detailed insights</p>
                  </CardContent>
                </Card>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  )
}

export default TimeSeriesDashboard
