import fs from 'fs'
import path from 'path'
import { Router, type Request, type Response } from 'express'
import { addVideo, getNextId, TEMP_DIR, VIDEOS_UPLOAD_DIR } from '../db.js'

const router = Router()

interface UploadMeta {
  fileName: string
  totalChunks: number
  fileSize: number
}

function getMetaPath(identifier: string): string {
  return path.join(TEMP_DIR, identifier, 'meta.json')
}

function readMeta(identifier: string): UploadMeta | null {
  const metaPath = getMetaPath(identifier)
  if (fs.existsSync(metaPath)) {
    try {
      return JSON.parse(fs.readFileSync(metaPath, 'utf-8'))
    } catch {
      return null
    }
  }
  return null
}

function writeMeta(identifier: string, meta: UploadMeta): void {
  const tempDir = path.join(TEMP_DIR, identifier)
  if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true })
  }
  fs.writeFileSync(getMetaPath(identifier), JSON.stringify(meta, null, 2), 'utf-8')
}

function getUploadedChunks(identifier: string): number[] {
  const tempDir = path.join(TEMP_DIR, identifier)
  const uploadedChunks: number[] = []

  if (fs.existsSync(tempDir)) {
    const files = fs.readdirSync(tempDir)
    for (const file of files) {
      const match = file.match(/^chunk-(\d+)$/)
      if (match) {
        uploadedChunks.push(parseInt(match[1], 10))
      }
    }
  }

  return uploadedChunks
}

router.get('/check', (req: Request, res: Response): void => {
  const identifier = req.query.identifier as string
  const fileName = req.query.fileName as string

  if (!identifier || !fileName) {
    res.status(400).json({ success: false, error: 'Missing identifier or fileName' })
    return
  }

  const uploadedChunks = getUploadedChunks(identifier)
  const meta = readMeta(identifier)

  res.json({
    uploadedChunks,
    totalChunks: meta?.totalChunks || null
  })
})

router.post('/chunk', (req: Request, res: Response): void => {
  const identifier = req.headers['x-identifier'] as string
  const chunkIndexStr = req.headers['x-chunk-index'] as string
  const fileName = req.headers['x-file-name'] as string
  const totalChunksStr = req.headers['x-total-chunks'] as string

  if (!identifier || chunkIndexStr === undefined || !fileName || !totalChunksStr) {
    res.status(400).json({ success: false, error: 'Missing required headers' })
    return
  }

  const chunkIndex = parseInt(chunkIndexStr, 10)
  const totalChunks = parseInt(totalChunksStr, 10)

  if (isNaN(chunkIndex) || isNaN(totalChunks) || totalChunks <= 0) {
    res.status(400).json({ success: false, error: 'Invalid chunk index or total chunks' })
    return
  }

  if (chunkIndex < 0 || chunkIndex >= totalChunks) {
    res.status(400).json({ success: false, error: 'Chunk index out of range' })
    return
  }

  const tempDir = path.join(TEMP_DIR, identifier)
  const existingMeta = readMeta(identifier)

  if (existingMeta) {
    if (existingMeta.totalChunks !== totalChunks) {
      res.status(400).json({ success: false, error: 'Total chunks mismatch' })
      return
    }
  } else {
    writeMeta(identifier, { fileName, totalChunks, fileSize: 0 })
  }

  if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true })
  }

  const chunkPath = path.join(tempDir, `chunk-${chunkIndex}`)
  fs.writeFileSync(chunkPath, req.body)

  res.json({ success: true, chunkIndex })
})

router.post('/merge', (req: Request, res: Response): void => {
  const { identifier, fileName, totalChunks, fileSize } = req.body

  if (!identifier || !fileName || !totalChunks || fileSize === undefined) {
    res.status(400).json({ success: false, error: 'Missing required fields' })
    return
  }

  const tempDir = path.join(TEMP_DIR, identifier)

  if (!fs.existsSync(tempDir)) {
    res.status(400).json({ success: false, error: 'No chunks found for this identifier' })
    return
  }

  const meta = readMeta(identifier)
  const uploadedChunks = getUploadedChunks(identifier).sort((a, b) => a - b)

  const expectedChunks = meta?.totalChunks || totalChunks

  if (uploadedChunks.length !== expectedChunks) {
    const missing: number[] = []
    for (let i = 0; i < expectedChunks; i++) {
      if (!uploadedChunks.includes(i)) {
        missing.push(i)
      }
    }
    res.status(400).json({
      success: false,
      error: 'Incomplete chunks',
      missingChunks: missing,
      uploadedCount: uploadedChunks.length,
      expectedCount: expectedChunks
    })
    return
  }

  for (let i = 0; i < expectedChunks; i++) {
    if (uploadedChunks[i] !== i) {
      res.status(400).json({ success: false, error: 'Missing chunk ' + i })
      return
    }
  }

  writeMeta(identifier, { fileName, totalChunks: expectedChunks, fileSize })

  const ext = path.extname(fileName)
  const nextId = getNextId()
  const finalFileName = `${nextId}${ext}`
  const finalPath = path.join(VIDEOS_UPLOAD_DIR, finalFileName)

  const chunkFiles: string[] = []
  for (let i = 0; i < expectedChunks; i++) {
    chunkFiles.push(path.join(tempDir, `chunk-${i}`))
  }

  const writeStream = fs.createWriteStream(finalPath)

  let index = 0

  function writeNext() {
    if (index >= chunkFiles.length) {
      writeStream.end()
      return
    }
    const readStream = fs.createReadStream(chunkFiles[index])
    readStream.pipe(writeStream, { end: false })
    readStream.on('end', () => {
      index++
      writeNext()
    })
    readStream.on('error', () => {
      writeStream.destroy()
      res.status(500).json({ success: false, error: 'Failed to merge chunks' })
    })
  }

  writeNext()

  writeStream.on('finish', () => {
    fs.rmSync(tempDir, { recursive: true, force: true })

    const video = addVideo({
      name: fileName,
      size: fileSize,
      file_path: finalPath,
    })

    res.json({ success: true, video: { id: video.id, name: video.name, size: video.size, created_at: video.created_at } })
  })

  writeStream.on('error', () => {
    res.status(500).json({ success: false, error: 'Failed to merge chunks' })
  })
})

export default router
