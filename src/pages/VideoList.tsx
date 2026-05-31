import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Film, Upload } from 'lucide-react'
import { useVideoStore } from '@/store/videoStore'

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) {
    return (bytes / (1024 * 1024 * 1024)).toFixed(1) + ' GB'
  }
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
}

function SkeletonCard() {
  return (
    <div className="rounded-xl bg-white p-4 shadow animate-pulse">
      <div className="h-36 bg-zinc-200 rounded-lg mb-3" />
      <div className="h-4 bg-zinc-200 rounded w-3/4 mb-2" />
      <div className="h-3 bg-zinc-200 rounded w-1/2 mb-1" />
      <div className="h-3 bg-zinc-200 rounded w-1/3" />
    </div>
  )
}

export default function VideoList() {
  const navigate = useNavigate()
  const { videos, loading, fetchVideos } = useVideoStore()

  useEffect(() => {
    fetchVideos()
  }, [fetchVideos])

  return (
    <div className="min-h-screen bg-zinc-50">
      <nav className="bg-zinc-900 text-white px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xl font-bold">
          <Film className="w-6 h-6 text-orange-500" />
          <span>邻里网盘</span>
        </div>
        <button
          onClick={() => navigate('/upload')}
          className="bg-orange-500 hover:bg-orange-600 text-white px-5 py-2 rounded-xl font-medium flex items-center gap-2 transition-colors"
        >
          <Upload className="w-4 h-4" />
          上传视频
        </button>
      </nav>

      <main className="max-w-6xl mx-auto px-4 py-8">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : videos.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-32 text-zinc-400">
            <Film className="w-16 h-16 mb-4" />
            <p className="text-lg">还没有视频，快来上传第一个吧</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {videos.map((video) => (
              <div
                key={video.id}
                onClick={() => navigate(`/play/${video.id}`)}
                className="rounded-xl bg-white shadow hover:shadow-lg transition-shadow cursor-pointer overflow-hidden"
              >
                <div className="h-36 bg-orange-100 flex items-center justify-center">
                  <Film className="w-12 h-12 text-orange-500" />
                </div>
                <div className="p-4">
                  <h3 className="font-medium text-zinc-800 truncate">
                    {video.name}
                  </h3>
                  <p className="text-sm text-zinc-500 mt-1">
                    {formatSize(video.size)}
                  </p>
                  <p className="text-sm text-zinc-400 mt-0.5">
                    {formatDate(video.created_at)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
