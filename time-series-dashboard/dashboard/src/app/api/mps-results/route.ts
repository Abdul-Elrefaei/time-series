import { NextRequest, NextResponse } from 'next/server'
import { readFileSync } from 'fs'
import { join } from 'path'
import { glob } from 'glob'

function movingAvg(arr: number[], window: number): number[] {
  if (!arr.length || window <= 1) return arr
  const out: number[] = []
  let sum = 0
  const q: number[] = []
  for (const v of arr) {
    q.push(v)
    sum += v
    if (q.length > window) sum -= q.shift() as number
    out.push(sum / q.length)
  }
  return out
}

function parseModelsField(s: string): string[] {
  if (!s) return []
  let t = s.trim()
  t = t.replace(/^\[/, '').replace(/\]$/, '')
  t = t.replace(/['"]/g, '')
  return t.replace(/,/g, ' ').split(/\s+/).filter(Boolean)
}

export async function GET(_request: NextRequest): Promise<NextResponse> {
  try {
    const baseDir = join(process.cwd(), 'python_backend')
    const files = glob.sync(join(baseDir, 'MPS_logs_*.csv'))

    if (files.length === 0) {
      return NextResponse.json({ success: false, message: 'No MPS results found', files: [] })
    }

    const mostRecent = files.sort((a, b) => {
      const statA = require('fs').statSync(a)
      const statB = require('fs').statSync(b)
      return statB.mtime.getTime() - statA.mtime.getTime()
    })[0]

    const csv = readFileSync(mostRecent, 'utf-8')
    const lines = csv.trim().split('\n')
    const headers = lines[0].split(',')
    const rows = lines.slice(1).map(line => {
      const vals = line.split(',')
      const row: any = {}
      headers.forEach((h, i) => row[h.trim()] = (vals[i] ?? '').trim())
      return row
    })

    // Extract series
    const t = rows.map((_, i) => i)
    const mpsMis = rows.map(r => Number(r.mis_cover_rate || '0'))
    const mcsMis = rows.map(r => Number(r.uncal_cover_rate || '0'))
    const mpsSizes = rows.map(r => parseModelsField(String(r.MPS || '')).length)
    const mcsSizes = rows.map(r => parseModelsField(String(r.uncal_MPS || '')).length)

    const alpha_bar = 0.2
    const window = 100

    const result = {
      dual_plot_data: {
        left_plot: {
          mps_rates: movingAvg(mpsMis, window),
          mcs_rates: movingAvg(mcsMis, window),
          time_steps: t,
          title: 'Miscoverage Rates',
          ylabel: 'Miscoverage Rate',
          target_line: alpha_bar
        },
        right_plot: {
          mps_sizes: mpsSizes,
          mcs_sizes: mcsSizes,
          time_steps: t,
          title: 'Model Set Sizes',
          ylabel: 'Set Size'
        }
      },
      metadata: {
        file_used: mostRecent,
        total_time_steps: rows.length,
        alpha_bar,
        window
      }
    }

    return NextResponse.json({ success: true, result })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error?.message || 'Failed to parse results' }, { status: 500 })
  }
} 