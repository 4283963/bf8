import { create } from 'zustand'
import type { Video } from '@/shared/types'

interface VideoState {
  videos: Video[]
  loading: boolean
  currentVideo: Video | null
  fetchVideos: () => Promise<void>
  setCurrentVideo: (video: Video | null) => void
  addVideo: (video: Video) => void
}

export const useVideoStore = create<VideoState>((set) => ({
  videos: [],
  loading: false,
  currentVideo: null,
  fetchVideos: async () => {
    set({ loading: true })
    try {
      const res = await fetch('/api/videos')
      const data = await res.json()
      set({ videos: data.videos || [], loading: false })
    } catch {
      set({ loading: false })
    }
  },
  setCurrentVideo: (video) => set({ currentVideo: video }),
  addVideo: (video) => set((state) => ({ videos: [...state.videos, video] })),
}))
