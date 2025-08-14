import { NextRequest, NextResponse } from 'next/server'
import { spawn, ChildProcessWithoutNullStreams } from 'child_process'
import path from 'path'

export async function POST(request: NextRequest): Promise<NextResponse> {
  console.log('🔬 Starting MPS Analysis (PyRserve Implementation)')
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
      label = 'pyserve_analysis'
    } = body as any

    const runnerPath = path.join(process.cwd(), 'python_backend', 'run_mps_from_csv.py')
    const artifactsDir = path.join(process.cwd(), 'python_backend')

    const config = JSON.stringify({
      csv_path, timestamp_col, value_col, differencing, data, models, mps_params, lag, min_train, label,
      artifacts_dir: artifactsDir
    })

    const startTime = Date.now()

    return new Promise((resolve) => {
      // Use virtual environment Python with PyRserve
      const venvPython = path.join(process.cwd(), 'venv_mps_source', 'bin', 'python')
      
      console.log(`🐍 Using virtual environment: ${venvPython}`)
      console.log(`📄 Running: ${runnerPath}`)
      
      const pythonProcess: ChildProcessWithoutNullStreams = spawn(venvPython, [runnerPath, config], {
        cwd: path.join(process.cwd(), 'python_backend'),
        stdio: ['pipe', 'pipe', 'pipe'],
        env: {
          ...process.env,
          // Set R environment variables for Rserve
          R_HOME: '/opt/homebrew/Cellar/r/4.5.1/lib/R',
          PATH: `/opt/homebrew/bin:${process.env.PATH}`,
          // Python environment
          PYTHONPATH: path.join(process.cwd(), 'python_backend'),
          // Ensure UTF-8 encoding
          LANG: 'en_US.UTF-8',
          LC_ALL: 'en_US.UTF-8'
        }
      })

      let stdout = ''
      let stderr = ''

      pythonProcess.stdout.on('data', (data: Buffer) => { 
        const output = data.toString()
        stdout += output
        // Log important progress messages
        if (output.includes('MPS analysis') || output.includes('Connected to Rserve') || output.includes('completed')) {
          console.log(`📊 ${output.trim()}`)
        }
      })
      
      pythonProcess.stderr.on('data', (data: Buffer) => {
        const output = data.toString()
        stderr += output
        if (output.trim() && !output.includes('dyld[')) {
          console.log(`⚠️  ${output.trim()}`)
        }
      })

      pythonProcess.on('close', (code: number | null) => {
        const executionTime = (Date.now() - startTime) / 1000
        console.log(`✅ PyRserve MPS completed in ${executionTime.toFixed(1)}s (exit code: ${code})`)

        try {
          const parsed = JSON.parse(stdout.trim() || '{}')
          if (code === 0 && parsed.success) {
            parsed.data = parsed.data || {}
            parsed.data.server_execution_time = executionTime
            parsed.data.api_route = '/api/mps'
            parsed.data.implementation = 'PyRserve-based MPS via R MCS'
            parsed.data.api_version = 'pyserve-v1'
            parsed.data.rserve_status = 'connected'
            return resolve(NextResponse.json(parsed))
          }

          console.error('❌ PyRserve MPS error:', parsed.error || `exit code ${code}`)
          return resolve(NextResponse.json({
            success: false,
            error: parsed.error || `PyRserve MPS runner failed with exit code ${code}`,
            stderr: stderr.substring(0, 2000),
            stdout_sample: stdout.substring(0, 1000),
            implementation: 'PyRserve-based MPS via R MCS',
            rserve_status: 'error'
          }, { status: 500 }))
        } catch (parseError: any) {
          console.error('❌ Failed to parse PyRserve MPS output:', parseError)
          return resolve(NextResponse.json({
            success: false,
            error: 'Failed to parse PyRserve MPS results',
            details: parseError?.message || 'Unknown parse error',
            stderr: stderr.substring(0, 2000),
            stdout_sample: stdout.substring(0, 1000),
            implementation: 'PyRserve-based MPS via R MCS'
          }, { status: 500 }))
        }
      })

      pythonProcess.on('error', (error: any) => {
        console.error('❌ Failed to start PyRserve MPS runner:', error)
        return resolve(NextResponse.json({
          success: false,
          error: 'Failed to start PyRserve MPS runner',
          details: error?.message || 'Unknown error',
          implementation: 'PyRserve-based MPS via R MCS'
        }, { status: 500 }))
      })
    })
  } catch (error: any) {
    console.error('❌ PyRserve MPS API Error:', error)
    return NextResponse.json({
      success: false,
      error: `PyRserve MPS API Error: ${error?.message || String(error)}`
    }, { status: 500 })
  }
} 