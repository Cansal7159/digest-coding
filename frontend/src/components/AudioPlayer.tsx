import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'

interface AudioPlayerProps {
  src: string
  autoPlay?: boolean
  onEnded?: () => void
  label?: string
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return '0:00'
  }

  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = Math.floor(seconds % 60)
  return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`
}

export function AudioPlayer({
  src,
  autoPlay = true,
  onEnded,
  label = 'Narration',
}: AudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const progressRef = useRef<HTMLButtonElement | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) {
      return
    }

    const syncTime = () => {
      setCurrentTime(audio.currentTime)
    }

    const syncMetadata = () => {
      setDuration(audio.duration || 0)
    }

    const markPlaying = () => {
      setIsPlaying(true)
    }

    const markPaused = () => {
      setIsPlaying(false)
    }

    const handleEnded = () => {
      setIsPlaying(false)
      setCurrentTime(audio.duration || 0)
      onEnded?.()
    }

    audio.addEventListener('timeupdate', syncTime)
    audio.addEventListener('loadedmetadata', syncMetadata)
    audio.addEventListener('play', markPlaying)
    audio.addEventListener('pause', markPaused)
    audio.addEventListener('ended', handleEnded)

    return () => {
      audio.removeEventListener('timeupdate', syncTime)
      audio.removeEventListener('loadedmetadata', syncMetadata)
      audio.removeEventListener('play', markPlaying)
      audio.removeEventListener('pause', markPaused)
      audio.removeEventListener('ended', handleEnded)
    }
  }, [onEnded])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) {
      return
    }

    audio.pause()
    setIsPlaying(false)
    setCurrentTime(0)
    setDuration(0)

    if (!src) {
      audio.removeAttribute('src')
      audio.load()
      return
    }

    audio.src = src
    audio.load()

    if (autoPlay) {
      audio.play().catch(() => {
        setIsPlaying(false)
      })
    }
  }, [autoPlay, src])

  function togglePlayback() {
    const audio = audioRef.current
    if (!audio || !src) {
      return
    }

    if (audio.paused) {
      audio.play().catch(() => {
        setIsPlaying(false)
      })
      return
    }

    audio.pause()
  }

  function seekAudio(event: React.MouseEvent<HTMLButtonElement>) {
    const audio = audioRef.current
    const progress = progressRef.current
    if (!audio || !progress || !duration) {
      return
    }

    const bounds = progress.getBoundingClientRect()
    const ratio = (event.clientX - bounds.left) / bounds.width
    const nextTime = Math.max(0, Math.min(duration, ratio * duration))
    audio.currentTime = nextTime
    setCurrentTime(nextTime)
  }

  const progress = duration ? (currentTime / duration) * 100 : 0

  return (
    <div className="surface-card flex items-center gap-4 px-4 py-3">
      <audio ref={audioRef} preload="metadata" />
      <motion.button
        whileTap={{ scale: 0.95 }}
        type="button"
        onClick={togglePlayback}
        disabled={!src}
        className="flex h-11 w-11 items-center justify-center rounded-full bg-[linear-gradient(135deg,#bd8540,#d8b06d)] text-lg font-semibold text-[#2f2317] shadow-[0_12px_30px_rgba(174,132,72,0.18)] transition disabled:cursor-not-allowed disabled:opacity-40"
      >
        {isPlaying ? '❚❚' : '▶'}
      </motion.button>
      <div className="min-w-0 flex-1">
        <div className="mb-2 flex items-center justify-between text-[11px] uppercase tracking-[0.24em] text-[#8f7b64]">
          <span>{label}</span>
          <span>
            {formatTime(currentTime)} / {formatTime(duration)}
          </span>
        </div>
        <button
          ref={progressRef}
          type="button"
          onClick={seekAudio}
          disabled={!src}
          className="relative h-2.5 w-full overflow-hidden rounded-full bg-[#eadfcd] disabled:cursor-not-allowed"
        >
          <motion.span
            className="absolute inset-y-0 left-0 rounded-full bg-[linear-gradient(90deg,#bd8540,#d8b06d)]"
            animate={{ width: `${progress}%` }}
            transition={{ type: 'spring', stiffness: 120, damping: 22 }}
          />
        </button>
      </div>
    </div>
  )
}
