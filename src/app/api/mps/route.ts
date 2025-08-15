import { NextRequest, NextResponse } from 'next/server'
import { spawn, ChildProcessWithoutNullStreams } from 'child_process'
import path from 'path'

export async function POST(request: NextRequest): Promise<NextResponse> {
  console.log('🔬 Starting MPS Analysis (Conda Environment - Fixed rpy2)')
  try {
    const body = await request.json()
    const {
      csv_path,
      timestamp_col,
      value_col,
      differencing = false,
      data,
      models = ['RF', 'AR1', 'AR2', 'AR3', 'AR4'],
      mps_params = { alpha_bar: 0.2, gamma: 0.1, lambda_max: 2000, beta_search: 20, alpha_search: 20, bootstrap: 50, start_n0: undefined, window_size: 100 },
      lag = 10,
      min_train,
      label = 'conda_mps_analysis'
    } = body as any

    const runnerPath = path.join(process.cwd(), 'python_backend', 'run_mps_from_csv.py')
    const artifactsDir = path.join(process.cwd(), 'python_backend')
    const mpsRepoDir = '/Users/abdulrahmanelrefaei/time-series/time-series/MPS' // Hardcoded path to researchers' repo

    const config = JSON.stringify({
      csv_path, timestamp_col, value_col, differencing, data, models, mps_params, lag, min_train, label,
      artifacts_dir: artifactsDir, mps_repo_dir: mpsRepoDir
    })

    const startTime = Date.now()

    return new Promise((resolve) => {
      // Use conda environment that has working rpy2
      const condaPath = '/Users/abdulrahmanelrefaei/miniconda3/envs/mps_env/bin/python'
      
      console.log(`🐍 Using conda environment: ${condaPath}`)
      console.log(`📄 Running: ${runnerPath}`)
      
      const pythonProcess: ChildProcessWithoutNullStreams = spawn(condaPath, [runnerPath, config], {
        cwd: path.join(process.cwd(), 'python_backend'),
        stdio: ['pipe', 'pipe', 'pipe'],
        env: {
          ...process.env,
          // Use conda's R environment
          PATH: `/Users/abdulrahmanelrefaei/miniconda3/envs/mps_env/bin:${process.env.PATH}`,
          R_HOME: '/Users/abdulrahmanelrefaei/miniconda3/envs/mps_env/lib/R'
        }
      })

      let stdout = ''
      let stderr = ''

      pythonProcess.stdout.on('data', (data: Buffer) => {
        stdout += data.toString()
      })

      pythonProcess.stderr.on('data', (data: Buffer) => {
        const output = data.toString()
        stderr += output
        if (output.trim()) {
          console.log('🔧', output.trim())
        }
      })

      pythonProcess.on('close', (code: number | null) => {
        const executionTime = (Date.now() - startTime) / 1000
        console.log(`✅ MPS completed in ${executionTime.toFixed(1)}s (exit code: ${code})`)

        try {
          const parsed = JSON.parse(stdout.trim() || '{}')
          if (code === 0 && parsed.success) {
            parsed.data = parsed.data || {}
            parsed.data.server_execution_time = executionTime
            parsed.data.api_route = '/api/mps'
            parsed.data.implementation = 'Research MPS via conda rpy2 (FIXED)'
            parsed.data.api_version = 'conda-v1'
            return resolve(NextResponse.json(parsed))
          }

          console.error('❌ MPS runner error:', parsed.error || `exit code ${code}`)
          return resolve(NextResponse.json({
            success: false,
            error: parsed.error || `MPS runner failed with exit code ${code}`,
            stderr: stderr.substring(0, 2000),
            stdout_sample: stdout.substring(0, 1000),
            implementation: 'Research MPS via conda rpy2 (FIXED)'
          }, { status: 500 }))
        } catch (parseError: any) {
          console.error('❌ Failed to parse MPS runner output:', parseError)
          return resolve(NextResponse.json({
            success: false,
            error: 'Failed to parse MPS results',
            details: parseError?.message || 'Unknown parse error',
            stderr: stderr.substring(0, 2000),
            stdout_sample: stdout.substring(0, 1000)
          }, { status: 500 }))
        }
      })

      pythonProcess.on('error', (error: any) => {
        console.error('❌ Failed to start MPS runner:', error)
        return resolve(NextResponse.json({
          success: false,
          error: 'Failed to start MPS runner',
          details: error?.message || 'Unknown error'
        }, { status: 500 }))
      })
    })
  } catch (error: any) {
    console.error('❌ MPS API Error:', error)
    return NextResponse.json({
      success: false,
      error: `MPS API Error: ${error?.message || String(error)}`
    }, { status: 500 })
  }
} 