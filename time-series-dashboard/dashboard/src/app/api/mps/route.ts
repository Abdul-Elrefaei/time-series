import { NextRequest, NextResponse } from 'next/server'
import { spawn, ChildProcessWithoutNullStreams } from 'child_process'
import path from 'path'

export async function POST(request: NextRequest): Promise<NextResponse> {
  console.log('[MPS] Starting analysis')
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
      label = 'full_implementation'
    } = body as any

    const runnerPath = path.join(process.cwd(), 'python_backend', 'run_mps_from_csv.py')
    const artifactsDir = path.join(process.cwd(), 'python_backend')
    const mpsRepoDir = process.env.MPS_REPO_DIR
      || path.join(process.cwd(), '..', '..', 'time-series', 'MPS')

    const pythonBin = process.env.MPS_PYTHON || 'python3'

    const config = JSON.stringify({
      csv_path, timestamp_col, value_col, differencing, data, models, mps_params, lag, min_train, label,
      artifacts_dir: artifactsDir, mps_repo_dir: mpsRepoDir
    })

    const startTime = Date.now()

    return new Promise((resolve) => {
      const pythonProcess: ChildProcessWithoutNullStreams = spawn(pythonBin, [runnerPath, config], {
        cwd: path.join(process.cwd(), 'python_backend'),
        stdio: ['pipe', 'pipe', 'pipe'],
        env: {
          ...process.env,
          PYTHONPATH: path.join(process.cwd(), 'python_backend'),
          OBJC_DISABLE_INITIALIZE_FORK_SAFETY: 'YES'
        }
      })

      let stdout = ''
      let stderr = ''

      pythonProcess.stdout.on('data', (data: Buffer) => { stdout += data.toString() })
      pythonProcess.stderr.on('data', (data: Buffer) => {
        const output = data.toString()
        stderr += output
        if (output.trim()) console.log(output.trim())
      })

      pythonProcess.on('close', (code: number | null) => {
        const executionTime = (Date.now() - startTime) / 1000
        console.log(`[MPS] Completed in ${executionTime.toFixed(1)}s (exit code: ${code})`)

        try {
          const parsed = JSON.parse(stdout.trim() || '{}')
          if (code === 0 && parsed.success) {
            parsed.data = parsed.data || {}
            parsed.data.server_execution_time = executionTime
            parsed.data.api_route = '/api/mps'
            parsed.data.implementation = parsed.data.implementation || 'Python MPS runner'
            parsed.data.api_version = 'venv-v1'
            return resolve(NextResponse.json(parsed))
          }

          console.error('[MPS] Runner error:', parsed.error || `exit code ${code}`)
          return resolve(NextResponse.json({
            success: false,
            error: parsed.error || `MPS runner failed with exit code ${code}`,
            stderr: stderr.substring(0, 2000),
            stdout_sample: stdout.substring(0, 1000),
            implementation: 'Python MPS runner'
          }, { status: 500 }))
        } catch (parseError: any) {
          console.error('[MPS] Failed to parse runner output:', parseError)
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
        console.error('[MPS] Failed to start runner:', error)
        return resolve(NextResponse.json({
          success: false,
          error: 'Failed to start MPS runner',
          details: error?.message || 'Unknown error'
        }, { status: 500 }))
      })
    })
  } catch (error: any) {
    console.error('[MPS] API error:', error)
    return NextResponse.json({
      success: false,
      error: `MPS API Error: ${error?.message || String(error)}`
    }, { status: 500 })
  }
}
