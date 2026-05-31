import { useState, useCallback, useRef } from 'react'

const CHUNK_SIZE = 5 * 1024 * 1024
const MAX_RETRIES = 3
const RETRY_DELAY_MS = 1000

interface CheckResponse {
  uploadedChunks: number[]
  totalChunks: number | null
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

export function useChunkUpload() {
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [status, setStatus] = useState('')
  const abortRef = useRef(false)

  const startUpload = useCallback(async (file: File) => {
    const identifier = `${file.name}-${file.size}-${file.lastModified}`
    const totalChunks = Math.ceil(file.size / CHUNK_SIZE)

    abortRef.current = false
    setUploading(true)
    setProgress(0)
    setStatus('正在上传...')

    let uploadedChunks: number[] = []

    const refreshUploadedChunks = async (): Promise<boolean> => {
      try {
        const checkRes = await fetch(
          `/api/upload/check?identifier=${encodeURIComponent(identifier)}&fileName=${encodeURIComponent(file.name)}`
        )
        if (!checkRes.ok) return false
        const checkData = await checkRes.json() as CheckResponse
        uploadedChunks = checkData.uploadedChunks || []
        return true
      } catch {
        return false
      }
    }

    const uploadChunk = async (index: number): Promise<boolean> => {
      if (abortRef.current) return false

      const start = index * CHUNK_SIZE
      const end = Math.min(start + CHUNK_SIZE, file.size)
      const chunk = file.slice(start, end)

      for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
        if (abortRef.current) return false

        try {
          const res = await fetch('/api/upload/chunk', {
            method: 'POST',
            body: chunk,
            headers: {
              'Content-Type': 'application/octet-stream',
              'x-identifier': identifier,
              'x-chunk-index': String(index),
              'x-file-name': file.name,
              'x-total-chunks': String(totalChunks),
            },
          })

          if (res.ok) {
            return true
          }

          if (attempt < MAX_RETRIES - 1) {
            await delay(RETRY_DELAY_MS * (attempt + 1))
          }
        } catch {
          if (attempt < MAX_RETRIES - 1) {
            await delay(RETRY_DELAY_MS * (attempt + 1))
          }
        }
      }

      return false
    }

    try {
      const checkOk = await refreshUploadedChunks()
      if (!checkOk) {
        throw new Error('无法连接服务器')
      }

      for (let i = 0; i < totalChunks; i++) {
        if (abortRef.current) {
          throw new Error('上传已取消')
        }

        if (uploadedChunks.includes(i)) {
          setProgress(Math.round(((i + 1) / totalChunks) * 100))
          continue
        }

        const success = await uploadChunk(i)
        if (!success) {
          setStatus(`网络错误，重试中... (${i + 1}/${totalChunks})`)
          const refreshOk = await refreshUploadedChunks()
          if (!refreshOk) {
            throw new Error('网络连接中断，请检查网络后重试')
          }
          if (uploadedChunks.includes(i)) {
            i--
            continue
          }
          throw new Error(`切片 ${i + 1} 上传失败`)
        }

        uploadedChunks.push(i)
        setProgress(Math.round(((i + 1) / totalChunks) * 100))
      }

      setStatus('合并中...')

      for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
        try {
          const mergeRes = await fetch('/api/upload/merge', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              identifier,
              fileName: file.name,
              totalChunks,
              fileSize: file.size,
            }),
          })

          if (mergeRes.ok) {
            const mergeData = await mergeRes.json()
            if (mergeData.success) {
              setStatus('上传完成！')
              setUploading(false)
              return mergeData.video
            }
          }

          if (mergeRes.status === 400) {
            const errorData = await mergeRes.json()
            if (errorData.missingChunks && errorData.missingChunks.length > 0) {
              setStatus('补传缺失切片...')
              await refreshUploadedChunks()
              for (const missing of errorData.missingChunks) {
                await uploadChunk(missing)
              }
              continue
            }
          }

          if (attempt < MAX_RETRIES - 1) {
            await delay(RETRY_DELAY_MS)
          }
        } catch {
          if (attempt < MAX_RETRIES - 1) {
            await delay(RETRY_DELAY_MS)
          }
        }
      }

      throw new Error('合并失败，请重试')
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '上传失败，请重试'
      setStatus(message)
      setUploading(false)
      throw err
    }
  }, [])

  const cancel = useCallback(() => {
    abortRef.current = true
    setStatus('已取消')
    setUploading(false)
  }, [])

  return { uploading, progress, status, startUpload, cancel }
}
