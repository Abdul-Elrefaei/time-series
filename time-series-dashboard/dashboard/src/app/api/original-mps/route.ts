import { NextRequest, NextResponse } from 'next/server'
import { spawn } from 'child_process'
import path from 'path'

export async function POST(request: NextRequest): Promise<NextResponse> {
  console.log('[original-mps] Starting analysis')

  try {
    const body = await request.json()
    const {
      dgp_type = "ARMA-AR",
      alpha_bar = 0.2,
      gamma = 0.1,
      lambda_max = 2000,
      T = 200,
      data = null,
      seed = 42
    } = body

    const bridgeScriptPath = path.join(process.cwd(), 'r_backend', 'original_mps_bridge.py')
    const config = JSON.stringify({
      dgp_type,
      alpha_bar,
      gamma,
      lambda_max,
      T,
      data,
      seed
    })

    console.log(`[original-mps] T=${T}, alpha_bar=${alpha_bar}, gamma=${gamma}, lambda_max=${lambda_max}, dgp=${dgp_type}`)

    const startTime = Date.now()
    const pythonBin = process.env.MPS_PYTHON || 'python3'

    return new Promise((resolve) => {
      const pythonProcess = spawn(pythonBin, [bridgeScriptPath, config], {
        cwd: path.join(process.cwd(), 'r_backend'),
        stdio: ['pipe', 'pipe', 'pipe'],
        timeout: 120000
      })

      let stdout = ''
      let stderr = ''

      pythonProcess.stdout.on('data', (data) => {
        stdout += data.toString()
      })

      pythonProcess.stderr.on('data', (data) => {
        const output = data.toString()
        stderr += output
        if (output.includes('ORIGINAL-MPS-BRIDGE:')) {
          console.log(output.trim())
        }
      })

      pythonProcess.on('close', (code) => {
        const executionTime = (Date.now() - startTime) / 1000
        console.log(`[original-mps] Completed in ${executionTime.toFixed(1)}s (exit code: ${code})`)

        if (code === 0) {
          try {
            const result = JSON.parse(stdout.trim())

            if (result.success) {
              result.data.server_execution_time = executionTime
              result.data.api_version = 'original-mps-v1'
              result.data.bridge_type = 'python_rpy2'

              const mpsData = result.data
              const avgMiscoverage = mpsData.mps_miscoverage_rate?.length > 0 ?
                mpsData.mps_miscoverage_rate.reduce((a: number, b: number) => a + b, 0) / mpsData.mps_miscoverage_rate.length : 0
              const avgSetSize = mpsData.mps_set_size?.length > 0 ?
                mpsData.mps_set_size.reduce((a: number, b: number) => a + b, 0) / mpsData.mps_set_size.length : 0

              console.log(`[original-mps] Results: ${mpsData.time_steps?.length || 0} steps, avg miscoverage=${avgMiscoverage.toFixed(3)}, avg set size=${avgSetSize.toFixed(1)}`)

              resolve(NextResponse.json(result))
            } else {
              console.error('[original-mps] Analysis failed:', result.error)
              resolve(NextResponse.json(result, { status: 500 }))
            }
          } catch (parseError) {
            console.error('[original-mps] Failed to parse results:', parseError)
            console.error('[original-mps] stdout (first 1000 chars):', stdout.substring(0, 1000))

            resolve(NextResponse.json({
              success: false,
              error: 'Failed to parse MPS results',
              details: parseError instanceof Error ? parseError.message : 'Unknown parse error',
              stdout_sample: stdout.substring(0, 500),
              execution_time: executionTime
            }, { status: 500 }))
          }
        } else {
          console.error('[original-mps] Process failed with exit code:', code)
          console.error('[original-mps] stderr:', stderr)

          resolve(NextResponse.json({
            success: false,
            error: `MPS process failed with exit code ${code}`,
            stderr: stderr.substring(0, 1000),
            stdout: stdout.substring(0, 500),
            execution_time: executionTime
          }, { status: 500 }))
        }
      })

      pythonProcess.on('error', (error) => {
        console.error('[original-mps] Failed to start process:', error)
        resolve(NextResponse.json({
          success: false,
          error: 'Failed to start MPS process',
          details: error.message
        }, { status: 500 }))
      })
    })

  } catch (error) {
    console.error('[original-mps] API error:', error)
    return NextResponse.json({
      success: false,
      error: 'MPS API error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  }
}
