import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const DATA_DIR = path.join(__dirname, '..', 'data')
const VIDEOS_FILE = path.join(DATA_DIR, 'videos.json')
const UPLOADS_DIR = path.join(__dirname, '..', 'uploads')
const TEMP_DIR = path.join(UPLOADS_DIR, 'temp')
const VIDEOS_UPLOAD_DIR = path.join(UPLOADS_DIR, 'videos')
const THUMBNAILS_DIR = path.join(UPLOADS_DIR, 'thumbnails')

export interface Video {
  id: number
  name: string
  size: number
  file_path: string
  created_at: string
}

function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })
  if (!fs.existsSync(TEMP_DIR)) fs.mkdirSync(TEMP_DIR, { recursive: true })
  if (!fs.existsSync(VIDEOS_UPLOAD_DIR)) fs.mkdirSync(VIDEOS_UPLOAD_DIR, { recursive: true })
  if (!fs.existsSync(THUMBNAILS_DIR)) fs.mkdirSync(THUMBNAILS_DIR, { recursive: true })
  if (!fs.existsSync(VIDEOS_FILE)) fs.writeFileSync(VIDEOS_FILE, '[]', 'utf-8')
}

ensureDirs()

function readData(): Video[] {
  const raw = fs.readFileSync(VIDEOS_FILE, 'utf-8')
  return JSON.parse(raw)
}

function writeData(videos: Video[]): void {
  fs.writeFileSync(VIDEOS_FILE, JSON.stringify(videos, null, 2), 'utf-8')
}

export function getVideos(): Video[] {
  return readData()
}

export function getVideoById(id: number): Video | undefined {
  return readData().find((v) => v.id === id)
}

export function addVideo(video: Omit<Video, 'id' | 'created_at'>): Video {
  const videos = readData()
  const nextId = getNextId()
  const newVideo: Video = {
    ...video,
    id: nextId,
    created_at: new Date().toISOString(),
  }
  videos.push(newVideo)
  writeData(videos)
  return newVideo
}

export function getNextId(): number {
  const videos = readData()
  if (videos.length === 0) return 1
  return Math.max(...videos.map((v) => v.id)) + 1
}

export { TEMP_DIR, VIDEOS_UPLOAD_DIR, THUMBNAILS_DIR }
