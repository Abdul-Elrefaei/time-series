import { NextRequest, NextResponse } from 'next/server'
import { spawn } from 'child_process'
import path from 'path'

export async function POST(request: NextRequest): Promise<NextResponse> {
  console.log('🔬 Starting Shibo\'s Original MPS Analysis')
  
  try {
    const body = await request.json()
    const { 
      csv_path,
      value_col = 'value',
      alpha_bar = 0.2, 
      gamma = 0.1,
      lambda_max = 2000,
      beta_search = 10,
      alpha_search = 10,
      bootstrap = 20,
      lag = 10,
      label = 'dashboard_analysis'
    } = body
    
    if (!csv_path) {
      return NextResponse.json({
        success: false,
        error: 'CSV file path is required'
      }, { status: 400 })
    }
    
    // Use the Shibo MPS bridge script
    const bridgeScriptPath = path.join(process.cwd(), 'python_backend', 'shibo_mps_bridge.py')
    const config = JSON.stringify({ 
      csv_path,
      value_col,
      alpha_bar, 
      gamma,
      lambda_max,
      beta_search,
      alpha_search,
      bootstrap,
      lag,
      label
    })
    
    console.log(`🔬 Running Shibo's Original MPS Bridge`)
    console.log(`⚙️ Config: α̅=${alpha_bar}, γ=${gamma}, λ_max=${lambda_max}`)
    console.log(`📊 Data: ${csv_path} (column: ${value_col})`)
    
    const startTime = Date.now()
    
    return new Promise((resolve) => {
      // Use Python from the conda environment
      const condaEnvPath = path.join(process.cwd(), 'venv_mps_source', 'bin', 'python')
      const pythonProcess = spawn(condaEnvPath, [bridgeScriptPath, config], {
        cwd: path.join(process.cwd(), 'python_backend'),
        stdio: ['pipe', 'pipe', 'pipe'],
        timeout: 300000  // 5 minute timeout for real analysis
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
        if (output.includes('🔬')) {
          console.log(output.trim())
        }
      })
      
      pythonProcess.on('close', (code) => {
        const executionTime = (Date.now() - startTime) / 1000
        console.log(`✅ Shibo's MPS Bridge completed in ${executionTime.toFixed(1)}s (exit code: ${code})`)
        
        if (code === 0) {
          try {
            // Parse the JSON output
            const result = JSON.parse(stdout.trim())
            
            if (result.success) {
              // Add execution metadata
              result.data.server_execution_time = executionTime
              result.data.api_version = 'shibo-mps-v1'
              result.data.bridge_type = 'python_direct'
              
              // Calculate summary metrics
              const mpsData = result.data
              const avgMiscoverage = mpsData.mps_miscoverage_rate?.length > 0 ? 
                mpsData.mps_miscoverage_rate.reduce((a: number, b: number) => a + b, 0) / mpsData.mps_miscoverage_rate.length : 0
              const avgSetSize = mpsData.mps_set_size?.length > 0 ?
                mpsData.mps_set_size.reduce((a: number, b: number) => a + b, 0) / mpsData.mps_set_size.length : 0
              
              console.log(`📈 Shibo's MPS Results:`)
              console.log(`   - Time steps analyzed: ${mpsData.time_steps?.length || 0}`)
              console.log(`   - Average miscoverage rate: ${avgMiscoverage.toFixed(3)} (target: ${alpha_bar})`)
              console.log(`   - Average MPS set size: ${avgSetSize.toFixed(1)}`)
              console.log(`   - Target achieved: ${Math.abs(avgMiscoverage - alpha_bar) < 0.1 ? 'YES' : 'NO'}`)
              console.log(`   - Implementation: Shibo's Original R/Python Functions`)
              
              resolve(NextResponse.json(result))
            } else {
              console.error('Shibo\'s MPS failed:', result.error)
              resolve(NextResponse.json(result, { status: 500 }))
            }
          } catch (parseError) {
            console.error('Failed to parse Shibo\'s MPS results:', parseError)
            console.error('Raw stdout (first 1000 chars):', stdout.substring(0, 1000))
            
            resolve(NextResponse.json({
              success: false,
              error: 'Failed to parse Shibo\'s MPS results',
              details: parseError instanceof Error ? parseError.message : 'Unknown parse error',
              stdout_sample: stdout.substring(0, 500),
              execution_time: executionTime
            }, { status: 500 }))
          }
        } else {
          console.error('Shibo\'s MPS process failed with exit code:', code)
          console.error('stderr:', stderr)
          
          resolve(NextResponse.json({
            success: false,
            error: `Shibo's MPS process failed with exit code ${code}`,
            stderr: stderr.substring(0, 1000),
            stdout: stdout.substring(0, 500),
            execution_time: executionTime
          }, { status: 500 }))
        }
      })
      
      pythonProcess.on('error', (error) => {
        console.error('Failed to start Shibo\'s MPS process:', error)
        resolve(NextResponse.json({
          success: false,
          error: 'Failed to start Shibo\'s MPS process',
          details: error.message
        }, { status: 500 }))
      })
    })
    
  } catch (error) {
    console.error('Shibo\'s MPS API error:', error)
    return NextResponse.json({
      success: false,
      error: 'Shibo\'s MPS API error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  }
} 