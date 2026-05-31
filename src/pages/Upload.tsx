import { useRef, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Upload as UploadIcon, RotateCcw } from 'lucide-react'
import { useChunkUpload } from '@/hooks/useChunkUpload'

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) {
    return (bytes / (1024 * 1024 * 1024)).toFixed(1) + ' GB'
  }
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

export default function Upload() {
  const navigate = useNavigate()
  const { uploading, progress, status, startUpload } = useChunkUpload()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [dragOver, setDragOver] = useState(false)

  const handleUpload = useCallback(async (file: File) => {
    try {
      await startUpload(file)
    } catch {
    }
  }, [startUpload])

  const handleFile = useCallback((file: File) => {
    setSelectedFile(file)
    handleUpload(file)
  }, [handleUpload])

  const handleRetry = useCallback(() => {
    if (selectedFile) {
      handleUpload(selectedFile)
    }
  }, [selectedFile, handleUpload])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const file = e.dataTransfer.files[0]
    if (file && file.type.startsWith('video/')) {
      handleFile(file)
    }
  }, [handleFile])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(true)
  }, [])

  const handleDragLeave = useCallback(() => {
    setDragOver(false)
  }, [])

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      handleFile(file)
    }
  }, [handleFile])

  const isDone = status === '上传完成！'
  const hasFailed = !uploading && !isDone && selectedFile && status && status !== '已取消'

  return (
    <div className="min-h-screen bg-zinc-50">
      <nav className="bg-zinc-900 text-white px-6 py-4 flex items-center gap-4">
        <button
          onClick={() => navigate('/')}
          className="hover:text-orange-400 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2 text-xl font-bold">
          <UploadIcon className="w-6 h-6 text-orange-500" />
          <span>上传视频</span>
        </div>
      </nav>

      <main className="max-w-2xl mx-auto px-4 py-12">
        {!selectedFile ? (
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-16 flex flex-col items-center justify-center cursor-pointer transition-colors ${
              dragOver
                ? 'border-orange-500 bg-orange-50'
                : 'border-zinc-300 bg-white hover:border-orange-400'
            }`}
          >
            <UploadIcon className="w-16 h-16 text-orange-400 mb-4" />
            <p className="text-lg text-zinc-600 font-medium">
              将视频文件拖到这里
            </p>
            <p className="text-sm text-zinc-400 mt-2">或点击选择文件</p>
            <input
              ref={fileInputRef}
              type="file"
              accept="video/*"
              onChange={handleInputChange}
              className="hidden"
            />
          </div>
        ) : (
          <div className="bg-white rounded-xl shadow p-6">
            <div className="mb-4">
              <p className="font-medium text-zinc-800 truncate">
                {selectedFile.name}
              </p>
              <p className="text-sm text-zinc-500 mt-1">
                {formatSize(selectedFile.size)}
              </p>
            </div>

            <div className="mb-3">
              <div className="w-full bg-zinc-200 rounded-full h-3 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    hasFailed ? 'bg-red-500' : 'bg-orange-500'
                  }`}
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-sm">
              <span className={
                uploading
                  ? 'text-orange-500'
                  : isDone
                  ? 'text-green-600'
                  : hasFailed
                  ? 'text-red-500'
                  : 'text-zinc-500'
              }>
                {status}
              </span>
              <span className="text-zinc-500">{progress}%</span>
            </div>

            {hasFailed && (
              <button
                onClick={handleRetry}
                className="mt-6 w-full bg-orange-500 hover:bg-orange-600 text-white py-3 rounded-xl font-medium transition-colors flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                继续上传（断点续传）
              </button>
            )}

            {isDone && (
              <button
                onClick={() => navigate('/')}
                className="mt-6 w-full bg-orange-500 hover:bg-orange-600 text-white py-3 rounded-xl font-medium transition-colors"
              >
                返回列表
              </button>
            )}
          </div>
        )}
      </main>
    </div>
  )
}
