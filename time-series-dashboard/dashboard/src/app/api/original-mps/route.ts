import { NextRequest, NextResponse } from 'next/server'
import { spawn } from 'child_process'
import path from 'path'

export async function POST(request: NextRequest): Promise<NextResponse> {
  console.log('🔬 Starting ORIGINAL Research MPS Analysis')
  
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
    
    // Use the original MPS bridge script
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
    
    console.log(`🔬 Running Original MPS Bridge`)
    console.log(`⚙️ Config: T=${T}, α̅=${alpha_bar}, γ=${gamma}, λ_max=${lambda_max}, DGP=${dgp_type}`)
    
    const startTime = Date.now()
    
    return new Promise((resolve) => {
      const pythonProcess = spawn('python3', [bridgeScriptPath, config], {
        cwd: path.join(process.cwd(), 'r_backend'),
        stdio: ['pipe', 'pipe', 'pipe'],
        timeout: 120000  // 2 minute timeout
      })
      
      let stdout = ''
      let stderr = ''
      
      pythonProcess.stdout.on('data', (data) => {
        stdout += data.toString()
      })
      
      pythonProcess.stderr.on('data', (data) => {
        const output = data.toString()
        stderr += output
        // Forward progress logs to console
        if (output.includes('ORIGINAL-MPS-BRIDGE:')) {
          console.log(output.trim())
        }
      })
      
      pythonProcess.on('close', (code) => {
        const executionTime = (Date.now() - startTime) / 1000
        console.log(`✅ Original MPS Bridge completed in ${executionTime.toFixed(1)}s (exit code: ${code})`)
        
        if (code === 0) {
          try {
            // Parse the JSON output
            const result = JSON.parse(stdout.trim())
            
            if (result.success) {
              // Add execution metadata
              result.data.server_execution_time = executionTime
              result.data.api_version = 'original-mps-v1'
              result.data.bridge_type = 'python_rpy2'
              
              // Calculate dashboard metrics
              const mpsData = result.data
              const avgMiscoverage = mpsData.mps_miscoverage_rate?.length > 0 ? 
                mpsData.mps_miscoverage_rate.reduce((a: number, b: number) => a + b, 0) / mpsData.mps_miscoverage_rate.length : 0
              const avgSetSize = mpsData.mps_set_size?.length > 0 ?
                mpsData.mps_set_size.reduce((a: number, b: number) => a + b, 0) / mpsData.mps_set_size.length : 0
              
              console.log(`📈 Original MPS Results:`)
              console.log(`   - Time steps analyzed: ${mpsData.time_steps?.length || 0}`)
              console.log(`   - Average miscoverage rate: ${avgMiscoverage.toFixed(3)} (target: ${alpha_bar})`)
              console.log(`   - Average MPS set size: ${avgSetSize.toFixed(1)}`)
              console.log(`   - Target achieved: ${Math.abs(avgMiscoverage - alpha_bar) < 0.1 ? 'YES' : 'NO'}`)
              console.log(`   - Implementation: Original R-based functions`)
              
              resolve(NextResponse.json(result))
            } else {
              console.error('Original MPS failed:', result.error)
              resolve(NextResponse.json(result, { status: 500 }))
            }
          } catch (parseError) {
            console.error('Failed to parse Original MPS results:', parseError)
            console.error('Raw stdout (first 1000 chars):', stdout.substring(0, 1000))
            
            resolve(NextResponse.json({
              success: false,
              error: 'Failed to parse Original MPS results',
              details: parseError instanceof Error ? parseError.message : 'Unknown parse error',
              stdout_sample: stdout.substring(0, 500),
              execution_time: executionTime
            }, { status: 500 }))
          }
        } else {
          console.error('Original MPS process failed with exit code:', code)
          console.error('stderr:', stderr)
          
          resolve(NextResponse.json({
            success: false,
            error: `Original MPS process failed with exit code ${code}`,
            stderr: stderr.substring(0, 1000),
            stdout: stdout.substring(0, 500),
            execution_time: executionTime
          }, { status: 500 }))
        }
      })
      
      pythonProcess.on('error', (error) => {
        console.error('Failed to start Original MPS process:', error)
        resolve(NextResponse.json({
          success: false,
          error: 'Failed to start Original MPS process',
          details: error.message
        }, { status: 500 }))
      })
    })
    
  } catch (error) {
    console.error('Original MPS API error:', error)
    return NextResponse.json({
      success: false,
      error: 'Original MPS API error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  }
}
