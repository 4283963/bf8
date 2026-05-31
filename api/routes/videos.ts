import fs from 'fs'
import { execFile } from 'child_process'
import path from 'path'
import { Router, type Request, type Response } from 'express'
import { getVideos, getVideoById, THUMBNAILS_DIR } from '../db.js'

const router = Router()

router.get('/', (_req: Request, res: Response): void => {
  const videos = getVideos()
  res.json({ videos })
})

router.get('/:id/stream', (req: Request, res: Response): void => {
  const id = parseInt(req.params.id, 10)
  const video = getVideoById(id)

  if (!video) {
    res.status(404).json({ success: false, error: 'Video not found' })
    return
  }

  if (!fs.existsSync(video.file_path)) {
    res.status(404).json({ success: false, error: 'Video file not found' })
    return
  }

  const stat = fs.statSync(video.file_path)
  const fileSize = stat.size
  const rangeHeader = req.headers.range

  if (rangeHeader) {
    const parts = rangeHeader.replace(/bytes=/, '').split('-')
    const start = parseInt(parts[0], 10)
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1

    if (start >= fileSize) {
      res.status(416).setHeader('Content-Range', `bytes */${fileSize}`)
      res.end()
      return
    }

    const chunkSize = end - start + 1
    const readStream = fs.createReadStream(video.file_path, { start, end })

    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': 'video/mp4',
    })

    readStream.pipe(res)
  } else {
    res.writeHead(200, {
      'Content-Length': fileSize,
      'Content-Type': 'video/mp4',
      'Accept-Ranges': 'bytes',
    })

    const readStream = fs.createReadStream(video.file_path)
    readStream.pipe(res)
  }
})

router.get('/:id/thumbnail', (req: Request, res: Response): void => {
  const id = parseInt(req.params.id, 10)
  const video = getVideoById(id)

  if (!video) {
    res.status(404).json({ success: false, error: 'Video not found' })
    return
  }

  if (!fs.existsSync(video.file_path)) {
    res.status(404).json({ success: false, error: 'Video file not found' })
    return
  }

  const timeStr = req.query.time as string
  if (!timeStr) {
    res.status(400).json({ success: false, error: 'Missing time parameter' })
    return
  }

  const time = parseFloat(timeStr)
  if (isNaN(time) || time < 0) {
    res.status(400).json({ success: false, error: 'Invalid time parameter' })
    return
  }

  const roundedTime = Math.round(time * 10) / 10
  const thumbnailDir = path.join(THUMBNAILS_DIR, String(id))
  const thumbnailPath = path.join(thumbnailDir, `${roundedTime}.jpg`)

  if (fs.existsSync(thumbnailPath)) {
    res.writeHead(200, {
      'Content-Type': 'image/jpeg',
      'Cache-Control': 'public, max-age=86400',
    })
    fs.createReadStream(thumbnailPath).pipe(res)
    return
  }

  if (!fs.existsSync(thumbnailDir)) {
    fs.mkdirSync(thumbnailDir, { recursive: true })
  }

  const ffmpegArgs = [
    '-ss', String(roundedTime),
    '-i', video.file_path,
    '-vframes', '1',
    '-vf', 'scale=160:-1',
    '-q:v', '4',
    '-y',
    thumbnailPath,
  ]

  execFile('ffmpeg', ffmpegArgs, { timeout: 5000 }, (err) => {
    if (err) {
      res.status(500).json({ success: false, error: 'Failed to generate thumbnail' })
      return
    }

    if (!fs.existsSync(thumbnailPath)) {
      res.status(500).json({ success: false, error: 'Thumbnail not generated' })
      return
    }

    res.writeHead(200, {
      'Content-Type': 'image/jpeg',
      'Cache-Control': 'public, max-age=86400',
    })
    fs.createReadStream(thumbnailPath).pipe(res)
  })
})

export default router
