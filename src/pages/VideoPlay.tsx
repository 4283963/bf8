import { useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useVideoStore } from '@/store/videoStore'
import VideoPlayer from '@/components/VideoPlayer'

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

export default function VideoPlay() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { videos, currentVideo, setCurrentVideo, fetchVideos } = useVideoStore()

  useEffect(() => {
    const video = videos.find((v) => v.id === Number(id))
    if (video) {
      setCurrentVideo(video)
    } else {
      fetchVideos().then(() => {
        const found = useVideoStore.getState().videos.find((v) => v.id === Number(id))
        setCurrentVideo(found || null)
      })
    }
    return () => setCurrentVideo(null)
  }, [id, videos, setCurrentVideo, fetchVideos])

  if (!currentVideo) {
    return (
      <div className="min-h-screen bg-zinc-50">
        <nav className="bg-zinc-900 text-white px-6 py-4 flex items-center gap-4">
          <button onClick={() => navigate('/')} className="hover:text-orange-400 transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <span className="text-xl font-bold">视频播放</span>
        </nav>
        <div className="flex items-center justify-center py-32 text-zinc-400">
          加载中...
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-zinc-50">
      <nav className="bg-zinc-900 text-white px-6 py-4 flex items-center gap-4">
        <button onClick={() => navigate('/')} className="hover:text-orange-400 transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <span className="text-xl font-bold">视频播放</span>
      </nav>

      <main className="max-w-4xl mx-auto px-4 py-8">
        <div className="bg-black rounded-xl overflow-hidden mb-6">
          <VideoPlayer
            src={`/api/videos/${currentVideo.id}/stream`}
            videoId={currentVideo.id}
          />
        </div>

        <div className="bg-white rounded-xl shadow p-6">
          <h2 className="text-lg font-bold text-zinc-800 mb-3">
            {currentVideo.name}
          </h2>
          <div className="flex gap-6 text-sm text-zinc-500">
            <span>文件大小：{formatSize(currentVideo.size)}</span>
            <span>上传日期：{formatDate(currentVideo.created_at)}</span>
          </div>
        </div>
      </main>
    </div>
  )
}
