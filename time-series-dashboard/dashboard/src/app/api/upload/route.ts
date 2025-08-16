import { NextRequest, NextResponse } from 'next/server'
import { promises as fs } from 'fs'
import path from 'path'
import crypto from 'crypto'

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const formData = await request.formData()
    const file = formData.get('file') as File | null

    if (!file) {
      return NextResponse.json({ success: false, error: 'No file uploaded' }, { status: 400 })
    }

    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)

    const uploadsDir = path.join(process.cwd(), 'public', 'uploads')
    await fs.mkdir(uploadsDir, { recursive: true })

    const id = crypto.randomBytes(8).toString('hex')
    const ext = path.extname(file.name || '.csv') || '.csv'
    const filename = `${id}${ext}`
    const filePath = path.join(uploadsDir, filename)

    await fs.writeFile(filePath, buffer)

    // Absolute path for backend consumption
    const absPath = filePath
    const publicUrl = `/uploads/${filename}`

    // Return a small preview (first few bytes not feasible server-side; client should preview separately if needed)
    return NextResponse.json({
      success: true,
      dataset_id: id,
      filename: file.name,
      path: publicUrl,
      abs_path: absPath
    })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error?.message || 'Upload failed' }, { status: 500 })
  }
} 