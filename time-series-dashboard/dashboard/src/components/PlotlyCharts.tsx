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
}: { 
  data: any[]
  title?: string
}) {
  if (!data || data.length === 0) {
    return <div className="h-[400px] flex items-center justify-center text-muted-foreground">No data available</div>
  }

  // Always use integer indices for the x-axis so Plotly spaces points
  // evenly regardless of date format (ISO, MM/DD/YYYY, plain numbers, etc.).
  // The original label is shown in hover text.
  const xIndices = data.map((_, i) => i)

  const traces = [
    {
      x: xIndices,
      y: data.map(d => d.original),
      customdata: data.map(d => d.date),
      name: 'Value',
      type: 'scatter' as const,
      mode: 'lines' as const,
      line: { color: '#2563eb', width: 2 },
      hovertemplate: 'Value: %{y:.4f}<br>Date: %{customdata}<extra></extra>',
    },
  ]

  const layout = {
    title: {
      text: title,
      font: { size: 16, family: 'Arial, sans-serif' }
    },
    xaxis: {
      title: 'Time Step',
      type: 'linear' as const,
      showgrid: true,
      gridcolor: 'rgba(128,128,128,0.1)',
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

// Compute rolling mean of an array over the given window size
function rollingMean(arr: number[], window: number): number[] {
  return arr.map((_, i) => {
    const start = Math.max(0, i - window + 1)
    const slice = arr.slice(start, i + 1)
    return slice.reduce((a, b) => a + b, 0) / slice.length
  })
}

// Research Visualization - Matching original matplotlib dual plots
export function ResearchPlots({ data, title, alphaBar }: {
  data: any;
  title?: string;
  alphaBar?: number;
}) {
  if (!data?.dual_plot_data) {
    return <div className="text-center text-muted-foreground">No MPS results yet. Upload data and run analysis.</div>
  }

  const { left_plot, right_plot } = data.dual_plot_data
  const target = alphaBar ?? left_plot.target_line ?? 0.2

  // The per-step miscoverage is a binary 0/1 indicator.
  // Paper Figure 1 uses a moving window of 100 to compute the displayed rate.
  const WIN = 100
  const smoothMPS = rollingMean(left_plot.mps_rates, WIN)
  const smoothMCS = rollingMean(left_plot.mcs_rates, WIN)

  const commonLayout = {
    showlegend: true,
    autosize: true,
    margin: { l: 55, r: 30, t: 50, b: 50 },
    plot_bgcolor: 'white',
    paper_bgcolor: 'white',
    legend: { x: 0, y: 1, bgcolor: 'rgba(255,255,255,0.8)' },
    hovermode: 'x unified' as const,
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Left Plot: Rolling Miscoverage Rates */}
      <div className="bg-white p-4 rounded-lg border shadow-sm">
        <Plot
          data={[
            {
              x: left_plot.time_steps,
              y: smoothMPS,
              type: 'scatter',
              mode: 'lines',
              name: 'MPS (rolling avg)',
              line: { color: '#1f77b4', width: 2 },
            },
            {
              x: left_plot.time_steps,
              y: smoothMCS,
              type: 'scatter',
              mode: 'lines',
              name: 'MCS (rolling avg)',
              line: { color: '#ff7f0e', width: 2 },
            },
            {
              x: left_plot.time_steps,
              y: new Array(left_plot.time_steps.length).fill(target),
              type: 'scatter',
              mode: 'lines',
              name: `Target α = ${target}`,
              line: { color: 'red', width: 1, dash: 'dash' },
            },
          ]}
          layout={{
            ...commonLayout,
            title: { text: `Miscoverage Rate (${WIN}-step moving window)`, font: { size: 14 } },
            xaxis: { title: 'Time Step' },
            yaxis: { title: 'Miscoverage Rate', range: [0, 1] },
          }}
          config={{ displayModeBar: false }}
          style={{ width: '100%', height: '350px' }}
          useResizeHandler={true}
        />
      </div>

      {/* Right Plot: Model Set Sizes */}
      <div className="bg-white p-4 rounded-lg border shadow-sm">
        <Plot
          data={[
            {
              x: right_plot.time_steps,
              y: right_plot.mps_sizes,
              type: 'scatter',
              mode: 'lines',
              name: 'MPS set size',
              line: { color: '#2ca02c', width: 2 },
            },
            {
              x: right_plot.time_steps,
              y: right_plot.mcs_sizes,
              type: 'scatter',
              mode: 'lines',
              name: 'MCS set size',
              line: { color: '#d62728', width: 2 },
            },
          ]}
          layout={{
            ...commonLayout,
            title: { text: 'Model Set Size Over Time', font: { size: 14 } },
            xaxis: { title: 'Time Step' },
            yaxis: { title: 'Number of Models' },
          }}
          config={{ displayModeBar: false }}
          style={{ width: '100%', height: '350px' }}
          useResizeHandler={true}
        />
      </div>
    </div>
  )
} 

// Model Selection Heatmap — which models are in M_t at each time step
export function ModelSelectionHeatmap({ data }: { data: any }) {
  if (!data?.dual_plot_data) return null

  const mpsData    = data.raw_mps_data
  const timeSteps  = data.dual_plot_data.left_plot.time_steps
  const models: string[] = mpsData?.models ?? []
  const inclusion: Record<string, number[]> = mpsData?.mps_inclusion ?? {}
  const bestPerStep: string[] = mpsData?.best_model_per_step ?? []

  if (!models.length || !timeSteps.length) return null

  // Downsample for readability: at most 300 columns
  const step = Math.max(1, Math.floor(timeSteps.length / 300))
  const tSampled   = timeSteps.filter((_: number, i: number) => i % step === 0)
  const incSampled: Record<string, number[]> = {}
  for (const m of models) {
    incSampled[m] = (inclusion[m] ?? []).filter((_: number, i: number) => i % step === 0)
  }

  // Build z-matrix: rows = models, cols = time steps
  const z = models.map(m => incSampled[m] ?? tSampled.map(() => 0))

  // Best-model trace: encode as model index
  const modelIndex: Record<string, number> = {}
  models.forEach((m, i) => { modelIndex[m] = i })
  const bestSampled = bestPerStep
    .filter((_: string, i: number) => i % step === 0)
    .map((m: string) => modelIndex[m] ?? -1)

  return (
    <div className="bg-white p-4 rounded-lg border shadow-sm">
      <h3 className="text-sm font-semibold mb-3 text-gray-800">
        Model Selection Over Time — Which Models Are in M<sub>t</sub>
      </h3>
      <Plot
        data={[
          {
            z,
            x: tSampled,
            y: models,
            type: 'heatmap',
            colorscale: [[0, '#f1f5f9'], [1, '#2563eb']],
            showscale: false,
            hovertemplate: 'Model: %{y}<br>Step: %{x}<br>In set: %{z}<extra></extra>',
            zmin: 0,
            zmax: 1,
          } as any,
          {
            x: tSampled,
            y: bestSampled.map((i: number) => models[i] ?? null),
            mode: 'markers',
            type: 'scatter',
            name: 'Best model at step',
            marker: { color: '#f97316', size: 4, symbol: 'diamond' },
            hovertemplate: 'Best model: %{y}<br>Step: %{x}<extra></extra>',
          } as any,
        ]}
        layout={{
          autosize: true,
          margin: { l: 55, r: 20, t: 20, b: 50 },
          plot_bgcolor: 'white',
          paper_bgcolor: 'white',
          xaxis: { title: 'Time Step', showgrid: false },
          yaxis: { title: 'Model', showgrid: false, autorange: 'reversed' },
          legend: { x: 1, y: 1, bgcolor: 'rgba(255,255,255,0.8)' },
          hovermode: 'closest',
        } as any}
        config={{ displayModeBar: false }}
        style={{ width: '100%', height: '220px' }}
        useResizeHandler={true}
      />
      <p className="text-xs text-gray-500 mt-2">
        Blue = model included in M<sub>t</sub>. Orange diamonds = actual best model at that step.
        When diamonds fall outside blue cells the algorithm was surprised — that drives the set to expand.
      </p>
    </div>
  )
}

// Model performance summary bar chart
export function ModelSummaryChart({ data }: { data: any }) {
  if (!data?.raw_mps_data?.model_stats) return null

  const stats  = data.raw_mps_data.model_stats as Record<string, { pct_best: number; pct_in_set: number }>
  const models = Object.keys(stats)
  if (!models.length) return null

  return (
    <div className="bg-white p-4 rounded-lg border shadow-sm">
      <h3 className="text-sm font-semibold mb-3 text-gray-800">
        Model Performance Summary
      </h3>
      <Plot
        data={[
          {
            x: models,
            y: models.map(m => stats[m].pct_best),
            name: '% steps where model was best',
            type: 'bar',
            marker: { color: '#f97316' },
            hovertemplate: '%{x}: best %{y:.1f}% of steps<extra></extra>',
          } as any,
          {
            x: models,
            y: models.map(m => stats[m].pct_in_set),
            name: '% steps where model was in M_t',
            type: 'bar',
            marker: { color: '#2563eb' },
            hovertemplate: '%{x}: in set %{y:.1f}% of steps<extra></extra>',
          } as any,
        ]}
        layout={{
          autosize: true,
          barmode: 'group',
          margin: { l: 50, r: 20, t: 20, b: 50 },
          plot_bgcolor: 'white',
          paper_bgcolor: 'white',
          xaxis: { title: 'Model' },
          yaxis: { title: '% of time steps', range: [0, 100] },
          legend: { x: 0.5, y: 1.15, orientation: 'h', xanchor: 'center' },
        } as any}
        config={{ displayModeBar: false }}
        style={{ width: '100%', height: '260px' }}
        useResizeHandler={true}
      />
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