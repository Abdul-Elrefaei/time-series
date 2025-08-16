// @ts-nocheck
"use client"

import React from 'react'
import dynamic from 'next/dynamic'
// Type definition for comparison data
interface ComparisonData {
  method: string
  avgSetSize: number
  miscoverageRate: number
  adaptability: number
  description?: string
}

// Dynamically import Plot with SSR disabled to avoid "self is not defined" error
const Plot = dynamic(() => import('react-plotly.js'), {
  ssr: false,
  loading: () => <div className="h-[400px] flex items-center justify-center text-muted-foreground">Loading chart...</div>
})

// Research Paper Figure 1 - Model Selection Criteria Comparison
export function MPSComparisonChart({ 
  data, 
  title = "Model Selection Criteria Comparison (α = 0.2)" 
}: { 
  data: ComparisonData[]
  title?: string 
}) {
  if (!data || data.length === 0) {
    return <div className="h-[400px] flex items-center justify-center text-muted-foreground">No data available</div>
  }

  const traces: any[] = [
    {
      x: data.map(d => d.time),
      y: data.map(d => d.MPS),
      name: 'MPS',
      type: 'scatter',
      mode: 'lines',
      line: { 
        color: '#ff7f0e', 
        width: 3,
        shape: 'spline'
      },
      hovertemplate: 'MPS: %{y:.3f}<br>Time: %{x}<extra></extra>'
    },
    {
      x: data.map(d => d.time),
      y: data.map(d => d.MCS),
      name: 'MCS',
      type: 'scatter',
      mode: 'lines',
      line: { 
        color: '#1f77b4', 
        width: 2,
        shape: 'spline'
      },
      hovertemplate: 'MCS: %{y:.3f}<br>Time: %{x}<extra></extra>'
    },
    {
      x: data.map(d => d.time),
      y: data.map(d => d.CV),
      name: 'CV',
      type: 'scatter',
      mode: 'lines',
      line: { 
        color: '#9467bd', 
        width: 2,
        shape: 'spline'
      },
      hovertemplate: 'CV: %{y:.3f}<br>Time: %{x}<extra></extra>'
    },
    {
      x: data.map(d => d.time),
      y: data.map(d => d.AIC),
      name: 'AIC',
      type: 'scatter',
      mode: 'lines',
      line: { 
        color: '#17becf', 
        width: 2,
        shape: 'spline'
      },
      hovertemplate: 'AIC: %{y:.3f}<br>Time: %{x}<extra></extra>'
    },
    {
      x: data.map(d => d.time),
      y: data.map(d => d.BIC),
      name: 'BIC',
      type: 'scatter',
      mode: 'lines',
      line: { 
        color: '#2ca02c', 
        width: 2,
        shape: 'spline'
      },
      hovertemplate: 'BIC: %{y:.3f}<br>Time: %{x}<extra></extra>'
    },
    {
      x: data.map(d => d.time),
      y: data.map(d => d.target),
      name: 'Target (α = 0.2)',
      type: 'scatter',
      mode: 'lines',
      line: { 
        color: 'black', 
        width: 1,
        dash: 'dash'
      },
      hovertemplate: 'Target: %{y:.1f}<br>Time: %{x}<extra></extra>'
    }
  ]

  const layout: any = {
    title: {
      text: title,
      font: { size: 16, family: 'Arial, sans-serif' }
    },
    xaxis: {
      title: 'Time Steps',
      showgrid: true,
      gridcolor: 'rgba(128,128,128,0.2)',
      range: [Math.min(...data.map(d => d.time)), Math.max(...data.map(d => d.time))]
    },
    yaxis: {
      title: 'Miscoverage Rate',
      range: [0, 1.0],
      showgrid: true,
      gridcolor: 'rgba(128,128,128,0.2)'
    },
    legend: {
      x: 1,
      y: 1,
      xanchor: 'right',
      yanchor: 'top',
      bgcolor: 'rgba(255,255,255,0.8)',
      bordercolor: 'rgba(0,0,0,0.2)',
      borderwidth: 1
    },
    showlegend: true,
    hovermode: 'x unified',
    margin: { l: 60, r: 60, t: 80, b: 60 },
    plot_bgcolor: 'white',
    paper_bgcolor: 'white'
  }

  const config: any = {
    displayModeBar: true,
    displaylogo: false,
    modeBarButtonsToRemove: ['pan2d', 'lasso2d', 'select2d'],
    toImageButtonOptions: {
      format: 'png',
      filename: 'mps_comparison',
      height: 600,
      width: 900,
      scale: 2
    }
  }

  return (
    <div className="w-full">
      <Plot
        data={traces as any}
        layout={layout as any}
        config={config as any}
        style={{ width: '100%', height: '400px' }}
        useResizeHandler={true}
      />
    </div>
  )
}

// Time Series Line Chart
export function TimeSeriesChart({ 
  data, 
  title = "Time Series Data",
  showOriginal = true,
  showAdjusted = true 
}: { 
  data: any[]
  title?: string
  showOriginal?: boolean
  showAdjusted?: boolean
}) {
  if (!data || data.length === 0) {
    return <div className="h-[400px] flex items-center justify-center text-muted-foreground">No data available</div>
  }

  const traces = []

  if (showOriginal) {
    traces.push({
      x: data.map(d => d.date),
      y: data.map(d => d.original),
      name: 'Original Series',
      type: 'scatter' as const,
      mode: 'lines' as const,
      line: { color: '#2563eb', width: 2 },
      hovertemplate: 'Original: %{y:.2f}<br>Date: %{x}<extra></extra>'
    })
  }

  if (showAdjusted) {
    traces.push({
      x: data.map(d => d.date),
      y: data.map(d => d.adjusted),
      name: 'Adjusted Series',
      type: 'scatter' as const,
      mode: 'lines' as const,
      line: { color: '#dc2626', width: 2, dash: 'dash' },
      hovertemplate: 'Adjusted: %{y:.2f}<br>Date: %{x}<extra></extra>'
    })
  }

  const layout = {
    title: {
      text: title,
      font: { size: 16, family: 'Arial, sans-serif' }
    },
    xaxis: {
      title: 'Date',
      showgrid: true,
      gridcolor: 'rgba(128,128,128,0.1)'
    },
    yaxis: {
      title: 'Value',
      showgrid: true,
      gridcolor: 'rgba(128,128,128,0.1)'
    },
    legend: {
      x: 0,
      y: 1,
      xanchor: 'left',
      yanchor: 'top'
    },
    hovermode: 'x unified',
    margin: { l: 60, r: 60, t: 80, b: 60 },
    plot_bgcolor: 'white',
    paper_bgcolor: 'white'
  }

  const config = {
    displayModeBar: true,
    displaylogo: false,
    modeBarButtonsToRemove: ['pan2d', 'lasso2d', 'select2d'],
    toImageButtonOptions: {
      format: 'png',
      filename: 'time_series',
      height: 600,
      width: 1000,
      scale: 2
    }
  }

  return (
    <div className="w-full">
      <Plot
        data={traces as any}
        layout={layout as any}
        config={config as any}
        style={{ width: '100%', height: '400px' }}
        useResizeHandler={true}
      />
    </div>
  )
}

// Model Set Size Evolution Chart
export function ModelSetSizeChart({ 
  data, 
  title = "Model Set Size Evolution" 
}: { 
  data: any[]
  title?: string 
}) {
  if (!data || data.length === 0) {
    return <div className="h-[300px] flex items-center justify-center text-muted-foreground">No data available</div>
  }

  // Filter and validate data
  const validData = data.filter(d => d && typeof d.time === 'number' && typeof d.modelSetSize === 'number')

  const traces = [
    {
      x: data.map(d => d.time),
      y: data.map(d => d.modelSetSize),
      name: 'Model Set Size |M_t|',
      type: 'scatter' as const,
      mode: 'lines+markers' as const,
      line: { color: '#8b5cf6', width: 3 },
      marker: { size: 4, color: '#8b5cf6' },
      hovertemplate: 'Set Size: %{y}<br>Time: %{x}<extra></extra>'
    },
    {
      x: data.map(d => d.time),
      y: data.map(() => 2), // Target reference line
      name: 'Target Size ≈ 2',
      type: 'scatter' as const,
      mode: 'lines' as const,
      line: { color: 'green', width: 1, dash: 'dash' },
      hovertemplate: 'Target: %{y}<br>Time: %{x}<extra></extra>'
    }
  ]

  const layout = {
    title: {
      text: title,
      font: { size: 14, family: 'Arial, sans-serif' }
    },
    xaxis: {
      title: 'Time Steps',
      showgrid: true,
      gridcolor: 'rgba(128,128,128,0.1)'
    },
    yaxis: {
      title: '|M_t|',
      showgrid: true,
      gridcolor: 'rgba(128,128,128,0.1)',
      range: [0, 10]
    },
    legend: {
      x: 1,
      y: 1,
      xanchor: 'right',
      yanchor: 'top'
    },
    hovermode: 'x unified',
    margin: { l: 50, r: 50, t: 60, b: 50 },
    plot_bgcolor: 'white',
    paper_bgcolor: 'white'
  }

  const config = {
    displayModeBar: true,
    displaylogo: false,
    modeBarButtonsToRemove: ['pan2d', 'lasso2d', 'select2d']
  }

  return (
    <div className="w-full">
      <Plot
        data={traces as any}
        layout={layout as any}
        config={config as any}
        style={{ width: '100%', height: '300px' }}
        useResizeHandler={true}
      />
    </div>
  )
}

// Miscoverage Rate Chart
export function MiscoverageChart({ 
  data, 
  title = "Miscoverage Rate vs Target" 
}: { 
  data: any[]
  title?: string 
}) {
  if (!data || data.length === 0) {
    return <div className="h-[300px] flex items-center justify-center text-muted-foreground">No data available</div>
  }

  const traces = [
    {
      x: data.map(d => d.time),
      y: data.map(d => d.miscoverageRate),
      name: 'Miscoverage Rate',
      type: 'scatter' as const,
      mode: 'lines+markers' as const,
      line: { color: '#ef4444', width: 2 },
      marker: { size: 3, color: '#ef4444' },
      hovertemplate: 'Miscoverage: %{y:.3f}<br>Time: %{x}<extra></extra>'
    },
    {
      x: data.map(d => d.time),
      y: data.map(() => 0.2), // Target reference line
      name: 'Target α-bar = 0.2',
      type: 'scatter' as const,
      mode: 'lines' as const,
      line: { color: 'green', width: 2, dash: 'dash' },
      hovertemplate: 'Target: %{y:.1f}<br>Time: %{x}<extra></extra>'
    }
  ]

  const layout = {
    title: {
      text: title,
      font: { size: 14, family: 'Arial, sans-serif' }
    },
    xaxis: {
      title: 'Time Steps',
      showgrid: true,
      gridcolor: 'rgba(128,128,128,0.1)'
    },
    yaxis: {
      title: 'Rate',
      showgrid: true,
      gridcolor: 'rgba(128,128,128,0.1)',
      range: [0, 1]
    },
    legend: {
      x: 1,
      y: 1,
      xanchor: 'right',
      yanchor: 'top'
    },
    hovermode: 'x unified',
    margin: { l: 50, r: 50, t: 60, b: 50 },
    plot_bgcolor: 'white',
    paper_bgcolor: 'white'
  }

  const config = {
    displayModeBar: true,
    displaylogo: false,
    modeBarButtonsToRemove: ['pan2d', 'lasso2d', 'select2d']
  }

  return (
    <div className="w-full">
      <Plot
        data={traces as any}
        layout={layout as any}
        config={config as any}
        style={{ width: '100%', height: '300px' }}
        useResizeHandler={true}
      />
    </div>
  )
}

// Model Inclusion Heatmap
export function ModelInclusionHeatmap({ 
  data, 
  title = "Model Inclusion Timeline" 
}: { 
  data: any[]
  title?: string 
}) {
  if (!data || data.length === 0) {
    return <div className="h-[400px] flex items-center justify-center text-muted-foreground">No data available</div>
  }

  const models = ['AR1', 'AR2', 'AR3', 'AR4', 'AR5', 'MA1', 'MA2', 'MA3', 'MA4', 'MA5']
  
  // Take every 5th data point to make heatmap readable
  const sampledData = data.filter((_, idx) => idx % 5 === 0).slice(-100)
  
  const z = models.map(model => 
    sampledData.map(d => d[model] || 0)
  )

  const trace = {
    z: z,
    x: sampledData.map(d => d.time),
    y: models,
    type: 'heatmap' as const,
    colorscale: [
      [0, '#f8f9fa'],    // Light gray for excluded
      [1, '#1f77b4']     // Blue for included
    ],
    showscale: false,
    hovertemplate: 'Model: %{y}<br>Time: %{x}<br>Included: %{z}<extra></extra>'
  }

  const layout = {
    title: {
      text: title,
      font: { size: 14, family: 'Arial, sans-serif' }
    },
    xaxis: {
      title: 'Time Steps',
      showgrid: false
    },
    yaxis: {
      title: 'Models',
      showgrid: false
    },
    margin: { l: 80, r: 50, t: 60, b: 50 },
    plot_bgcolor: 'white',
    paper_bgcolor: 'white'
  }

  const config = {
    displayModeBar: true,
    displaylogo: false,
    modeBarButtonsToRemove: ['pan2d', 'lasso2d', 'select2d']
  }

  return (
    <div className="w-full">
              <Plot
          data={[trace] as any}
          layout={layout as any}
          config={config as any}
        style={{ width: '100%', height: '400px' }}
        useResizeHandler={true}
      />
    </div>
  )
}

// Algorithm Parameters Evolution  
export function ParameterEvolutionChart({ 
  data, 
  title = "Algorithm Parameter Evolution" 
}: { 
  data: any[]
  title?: string 
}) {
  if (!data || data.length === 0) {
    return <div className="h-[300px] flex items-center justify-center text-muted-foreground">No data available</div>
  }

  const traces = [
    {
      x: data.map(d => d.time),
      y: data.map(d => d.alphaT),
      name: 'α_t',
      type: 'scatter' as const,
      mode: 'lines' as const,
      line: { color: '#8b5cf6', width: 2 },
      yaxis: 'y',
      hovertemplate: 'α_t: %{y:.3f}<br>Time: %{x}<extra></extra>'
    },
    {
      x: data.map(d => d.time),
      y: data.map(d => d.lambdaT),
      name: 'λ_t',
      type: 'scatter' as const,
      mode: 'lines' as const,
      line: { color: '#f59e0b', width: 2 },
      yaxis: 'y2',
      hovertemplate: 'λ_t: %{y:.1f}<br>Time: %{x}<extra></extra>'
    }
  ]

  const layout = {
    title: {
      text: title,
      font: { size: 14, family: 'Arial, sans-serif' }
    },
    xaxis: {
      title: 'Time Steps',
      showgrid: true,
      gridcolor: 'rgba(128,128,128,0.1)'
    },
    yaxis: {
      title: 'α_t',
      side: 'left',
      showgrid: true,
      gridcolor: 'rgba(128,128,128,0.1)',
      range: [0, 0.5]
    },
    yaxis2: {
      title: 'λ_t',
      side: 'right',
      overlaying: 'y',
      showgrid: false,
      range: [0, 2000]
    },
    legend: {
      x: 1,
      y: 1,
      xanchor: 'right',
      yanchor: 'top'
    },
    hovermode: 'x unified',
    margin: { l: 60, r: 60, t: 60, b: 50 },
    plot_bgcolor: 'white',
    paper_bgcolor: 'white'
  }

  const config = {
    displayModeBar: true,
    displaylogo: false,
    modeBarButtonsToRemove: ['pan2d', 'lasso2d', 'select2d']
  }

  return (
    <div className="w-full">
      <Plot
        data={traces as any}
        layout={layout as any}
        config={config as any}
        style={{ width: '100%', height: '300px' }}
        useResizeHandler={true}
      />
    </div>
  )
}

// Performance Comparison Bar Chart
export function PerformanceComparisonChart({ 
  data, 
  title = "Method Performance Comparison" 
}: { 
  data: any[]
  title?: string 
}) {
  if (!data || data.length === 0) {
    return <div className="h-[300px] flex items-center justify-center text-muted-foreground">No data available</div>
  }

  const traces = [
    {
      x: data.map(d => d.method),
      y: data.map(d => d.avgSetSize),
      name: 'Avg Set Size',
      type: 'bar' as const,
      marker: { color: '#3b82f6' },
      hovertemplate: 'Set Size: %{y:.1f}<br>Method: %{x}<extra></extra>'
    },
    {
      x: data.map(d => d.method),
      y: data.map(d => d.miscoverageRate),
      name: 'Miscoverage Rate',
      type: 'bar' as const,
      marker: { color: '#ef4444' },
      hovertemplate: 'Miscoverage: %{y:.3f}<br>Method: %{x}<extra></extra>'
    },
    {
      x: data.map(d => d.method),
      y: data.map(d => d.adaptability),
      name: 'Adaptability',
      type: 'bar' as const,
      marker: { color: '#10b981' },
      hovertemplate: 'Adaptability: %{y:.3f}<br>Method: %{x}<extra></extra>'
    }
  ]

  const layout = {
    title: {
      text: title,
      font: { size: 14, family: 'Arial, sans-serif' }
    },
    xaxis: {
      title: 'Methods',
      showgrid: false
    },
    yaxis: {
      title: 'Score',
      showgrid: true,
      gridcolor: 'rgba(128,128,128,0.1)'
    },
    barmode: 'group',
    legend: {
      x: 1,
      y: 1,
      xanchor: 'right',
      yanchor: 'top'
    },
    margin: { l: 60, r: 60, t: 60, b: 80 },
    plot_bgcolor: 'white',
    paper_bgcolor: 'white'
  }

  const config = {
    displayModeBar: true,
    displaylogo: false,
    modeBarButtonsToRemove: ['pan2d', 'lasso2d', 'select2d']
  }

  return (
    <div className="w-full">
      <Plot
        data={traces as any}
        layout={layout as any}
        config={config as any}
        style={{ width: '100%', height: '300px' }}
        useResizeHandler={true}
      />
    </div>
  )
} 

// Research Visualization - Matching original matplotlib dual plots
export function ResearchPlots({ data, title, alphaBar }: {
  data: any;
  title?: string;
  alphaBar?: number;
}) {
  if (!data?.dual_plot_data) {
    return <div className="text-center text-muted-foreground">No dual plot data available</div>
  }

  const { left_plot, right_plot } = data.dual_plot_data

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Left Plot: Miscoverage Rates - Research Style */}
      <div className="bg-white p-4 rounded-lg border shadow-sm">
        <Plot
          data={[
            {
              x: left_plot.time_steps,
              y: left_plot.mps_rates,
              type: 'scatter',
              mode: 'lines',
              name: 'MPS',
              line: { color: '#1f77b4', width: 2 },
            },
            {
              x: left_plot.time_steps,
              y: left_plot.mcs_rates,
              type: 'scatter',
              mode: 'lines',
              name: 'MCS',
              line: { color: '#ff7f0e', width: 2 },
            },
            {
              x: left_plot.time_steps,
              y: new Array(left_plot.time_steps.length).fill(alphaBar || left_plot.target_line || 0.2),
              type: 'scatter',
              mode: 'lines',
              name: 'Target α',
              line: { color: 'red', width: 1, dash: 'dash' },
            }
          ]}
          layout={{
            title: left_plot.title || 'Miscoverage Rates',
            xaxis: { title: 'Time Steps' },
            yaxis: { title: left_plot.ylabel || 'Rate' },
            showlegend: true,
            width: 500,
            height: 350,
            margin: { l: 50, r: 50, t: 50, b: 50 }
          }}
          config={{ displayModeBar: false, responsive: true }}
        />
      </div>

      {/* Right Plot: Model Set Sizes - Research Style */}
      <div className="bg-white p-4 rounded-lg border shadow-sm">
        <Plot
          data={[
            {
              x: right_plot.time_steps,
              y: right_plot.mps_sizes,
              type: 'scatter',
              mode: 'lines',
              name: 'MPS Size',
              line: { color: '#2ca02c', width: 2 },
            },
            {
              x: right_plot.time_steps,
              y: right_plot.mcs_sizes,
              type: 'scatter',
              mode: 'lines',
              name: 'MCS Size',
              line: { color: '#d62728', width: 2 },
            }
          ]}
          layout={{
            title: right_plot.title || 'Model Set Sizes',
            xaxis: { title: 'Time Steps' },
            yaxis: { title: right_plot.ylabel || 'Size' },
            showlegend: true,
            width: 500,
            height: 350,
            margin: { l: 50, r: 50, t: 50, b: 50 }
          }}
          config={{ displayModeBar: false, responsive: true }}
        />
      </div>
    </div>
  )
} 

// @ts-ignore
export function DualLinePlot({ 
  data, 
  title, 
  ylabel,
  height = 400 
}: { 
  data: {
    mps_data: number[]
    mcs_data: number[]
    time_steps: number[]
    target_line?: number
  }
  title: string
  ylabel: string
  height?: number
}) {
  if (!data || !data.mps_data || !data.mcs_data || data.mps_data.length === 0) {
    return <div className={`h-[${height}px] flex items-center justify-center text-muted-foreground`}>No data available</div>
  }

  // Fix Plotly types for DualLinePlot
  const traces: any[] = [
    {
      x: data.time_steps,
      y: data.mps_data,
      name: 'MPS',
      type: 'scatter',
      mode: 'lines',
      line: { color: '#dc2626', width: 2 },
      hovertemplate: 'MPS: %{y:.4f}<extra></extra>'
    },
    {
      x: data.time_steps,
      y: data.mcs_data,
      name: 'MCS',
      type: 'scatter',
      mode: 'lines',
      line: { color: '#2563eb', width: 2 },
      hovertemplate: 'MCS: %{y:.4f}<extra></extra>'
    }
  ]

  // Add target line if provided
  if (data.target_line !== undefined) {
    traces.push({
      x: data.time_steps,
      y: Array(data.time_steps.length).fill(data.target_line),
      name: 'Target',
      type: 'scatter',
      mode: 'lines',
      line: { color: '#ef4444', width: 2, dash: 'dot' },
      hovertemplate: `Target: ${data.target_line}<extra></extra>`
    })
  }

  const layout: any = {
    title: {
      text: title,
      font: { size: 14, family: 'Inter, sans-serif' }
    },
    xaxis: {
      title: { text: 'Time Step' },
      showgrid: true,
      gridcolor: '#f0f0f0'
    },
    yaxis: {
      title: { text: ylabel },
      showgrid: true,
      gridcolor: '#f0f0f0'
    },
    legend: {
      x: 0,
      y: 1,
      bgcolor: 'rgba(255,255,255,0.8)'
    },
    hovermode: 'x unified',
    margin: { l: 50, r: 30, t: 40, b: 40 },
    plot_bgcolor: 'white',
    paper_bgcolor: 'white'
  }

  const config: any = {
    displayModeBar: true,
    displaylogo: false,
    modeBarButtonsToRemove: ['pan2d', 'lasso2d'],
    toImageButtonOptions: {
      format: 'png',
      filename: `${title.replace(/\s+/g, '_')}_plot`,
      height: height || 400,
      width: 800,
      scale: 2
    }
  }

  return (
    <div className="w-full">
          {/* @ts-ignore */}
    <Plot
      data={traces as any}
      layout={layout as any}
      config={config as any}
      style={{ width: '100%', height: `${height}px` }}
    />
    </div>
  )
} 