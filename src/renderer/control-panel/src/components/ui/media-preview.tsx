import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CheckCircle, Maximize, Music, Play, Pause, Square, Volume2 } from 'lucide-react'
import { detectMediaType } from '@shared/media'
import { mediaUrl, mediaCrossOrigin } from '@shared/mediaUrl'
import type { MediaPlaybackState } from '@shared/types/ipc'
import { Button } from '@renderer/components/ui/button'
import { Hint } from '@renderer/components/ui/hint'
import { cn } from '@renderer/lib/utils'

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

/**
 * One row of transport controls. Audio used to take a visualiser plus three
 * rows, which pushed the answers out of view in both the editor and the runner.
 */
const TransportRow = ({
  playing,
  onToggle,
  onStop,
  currentTime,
  duration,
  onSeek,
  volume,
  onVolume,
  onDragStart,
  onDragEnd,
  extra
}: {
  playing: boolean
  onToggle: () => void
  onStop: () => void
  currentTime: number
  duration: number
  onSeek: (e: React.ChangeEvent<HTMLInputElement>) => void
  volume: number
  onVolume: (e: React.ChangeEvent<HTMLInputElement>) => void
  onDragStart?: () => void
  onDragEnd?: () => void
  extra?: React.ReactNode
}) => {
  const { t } = useTranslation()
  return (
    <div className="flex items-center gap-1.5">
      <Hint label={playing ? t('media.pause') : t('media.play')}>
        <Button
          size="icon-sm"
          variant="outline"
          onClick={onToggle}
          aria-label={playing ? t('media.pause') : t('media.play')}
        >
          {playing ? <Pause /> : <Play />}
        </Button>
      </Hint>
      <Hint label={t('media.stop')}>
        <Button size="icon-sm" variant="outline" onClick={onStop} aria-label={t('media.stop')}>
          <Square />
        </Button>
      </Hint>
      <span className="w-9 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
        {formatTime(currentTime)}
      </span>
      <input
        type="range"
        min={0}
        max={duration || 0}
        step={0.1}
        value={currentTime}
        onChange={onSeek}
        onPointerDown={onDragStart}
        onPointerUp={onDragEnd}
        aria-label={t('media.position')}
        className="h-1.5 min-w-12 flex-1 cursor-pointer accent-primary"
      />
      <span className="w-9 shrink-0 text-xs tabular-nums text-muted-foreground">
        {formatTime(duration)}
      </span>
      <Volume2 className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      <input
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={volume}
        onChange={onVolume}
        onPointerDown={onDragStart}
        onPointerUp={onDragEnd}
        aria-label={t('media.volume')}
        className="h-1.5 w-16 shrink-0 cursor-pointer accent-primary"
      />
      {extra}
    </div>
  )
}

// ── IPC media controls (runner) ──────────────────────────────────

export const MediaControls = ({
  mediaType,
  showFullscreen = true
}: {
  mediaType: 'audio' | 'video'
  showFullscreen?: boolean
}) => {
  const { t } = useTranslation()
  const [playing, setPlaying] = useState(false)
  const [state, setState] = useState<MediaPlaybackState>({
    currentTime: 0,
    duration: 0,
    volume: 0.1
  })
  const draggingRef = useRef(false)
  const prevTimeRef = useRef(0)

  useEffect(() => {
    return window.api.onMediaStateUpdate((incoming) => {
      if (!draggingRef.current) setState(incoming)
      setPlaying(incoming.currentTime !== prevTimeRef.current && incoming.currentTime > 0)
      prevTimeRef.current = incoming.currentTime
    })
  }, [])

  const togglePlay = useCallback(() => {
    if (playing) {
      window.api.mediaPause()
      setPlaying(false)
    } else {
      window.api.mediaPlay()
      setPlaying(true)
    }
  }, [playing])

  const stop = useCallback(() => {
    window.api.mediaStop()
    setPlaying(false)
  }, [])

  const startDrag = useCallback(() => { draggingRef.current = true }, [])
  const stopDrag = useCallback(() => {
    setTimeout(() => { draggingRef.current = false }, 150)
  }, [])

  const handleSeek = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const time = Number(e.target.value)
      setState((prev) => ({ ...prev, currentTime: time }))
      window.api.mediaSeek(time)
    },
    []
  )

  const handleVolume = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const vol = Number(e.target.value)
      setState((prev) => ({ ...prev, volume: vol }))
      window.api.mediaSetVolume(vol)
    },
    []
  )

  return (
    <div
      className="rounded-lg border border-border px-2 py-1.5"
      role="group"
      aria-label={mediaType === 'audio' ? t('runner.audioControls') : t('runner.videoControls')}
    >
      <TransportRow
        playing={playing}
        onToggle={togglePlay}
        onStop={stop}
        currentTime={state.currentTime}
        duration={state.duration}
        onSeek={handleSeek}
        volume={state.volume}
        onVolume={handleVolume}
        onDragStart={startDrag}
        onDragEnd={stopDrag}
        extra={
          mediaType === 'video' &&
          showFullscreen && (
            <Hint label={t('actions.fullscreen')}>
              <Button
                size="icon-sm"
                variant="outline"
                onClick={() => window.api.mediaToggleFullscreen()}
                aria-label={t('actions.fullscreen')}
              >
                <Maximize />
              </Button>
            </Hint>
          )
        }
      />
    </div>
  )
}

// ── Local media player (builder preview) ──────────────────────────

const LocalMediaPlayer = ({ src, mediaType }: { src: string; mediaType: 'audio' | 'video' }) => {
  const audioRef = useRef<HTMLAudioElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(0.1)
  const [playing, setPlaying] = useState(false)
  const draggingRef = useRef(false)

  const el = () => (mediaType === 'audio' ? audioRef.current : videoRef.current)

  useEffect(() => {
    window.api.getDefaultVolume().then((v) => {
      setVolume(v)
      const m = el()
      if (m) m.volume = v
    })
  }, [])

  useEffect(() => {
    const m = el()
    if (!m) return
    const onTime = () => { if (!draggingRef.current) setCurrentTime(m.currentTime) }
    const onMeta = () => setDuration(m.duration || 0)
    const onVol = () => setVolume(m.volume)
    const onPlay = () => setPlaying(true)
    const onPause = () => setPlaying(false)
    m.addEventListener('timeupdate', onTime)
    m.addEventListener('loadedmetadata', onMeta)
    m.addEventListener('volumechange', onVol)
    m.addEventListener('play', onPlay)
    m.addEventListener('pause', onPause)
    return () => {
      m.removeEventListener('timeupdate', onTime)
      m.removeEventListener('loadedmetadata', onMeta)
      m.removeEventListener('volumechange', onVol)
      m.removeEventListener('play', onPlay)
      m.removeEventListener('pause', onPause)
    }
  }, [src, mediaType])

  const startDrag = useCallback(() => { draggingRef.current = true }, [])
  const stopDrag = useCallback(() => {
    setTimeout(() => { draggingRef.current = false }, 150)
  }, [])

  const toggle = useCallback(() => {
    const m = el()
    if (!m) return
    if (m.paused) m.play(); else m.pause()
  }, [mediaType])

  const stop = useCallback(() => {
    const m = el()
    if (!m) return
    m.pause()
    m.currentTime = 0
  }, [mediaType])

  const handleSeek = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const time = Number(e.target.value)
      setCurrentTime(time)
      const m = el()
      if (m) m.currentTime = time
    },
    [mediaType]
  )

  const handleVolume = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const m = el()
      if (m) m.volume = Number(e.target.value)
    },
    [mediaType]
  )

  return (
    <div className="space-y-2">
      {mediaType === 'audio' && (
        <audio ref={audioRef} src={src} crossOrigin={mediaCrossOrigin(src)} preload="auto" />
      )}
      {mediaType === 'video' && (
        <video
          ref={videoRef}
          src={src}
          crossOrigin={mediaCrossOrigin(src)}
          preload="auto"
          className="max-w-full max-h-[200px] rounded"
        />
      )}
      <TransportRow
        playing={playing}
        onToggle={toggle}
        onStop={stop}
        currentTime={currentTime}
        duration={duration}
        onSeek={handleSeek}
        volume={volume}
        onVolume={handleVolume}
        onDragStart={startDrag}
        onDragEnd={stopDrag}
      />
    </div>
  )
}

// ── MediaPreview ───────────────────────────────────────────────────

interface MediaPreviewProps {
  /** Raw media filename / UUID stored in the quiz document. */
  media: string | null | undefined
  /** Show a fullscreen button below images. Default: false */
  fullscreenButton?: boolean
  /** Show IPC playback controls for audio/video. Default: false */
  playbackControls?: boolean
  /** Show a local inline player for audio/video preview. Default: false */
  localPlayer?: boolean
  /** Extra classes on the img element. */
  imageClassName?: string
  className?: string
}

/**
 * Renders a media preview for a question attachment.
 *
 * - image  → <img> (+ optional fullscreen button)
 * - audio/video + localPlayer → local inline player with controls
 * - audio/video + playbackControls → IPC-driven <MediaControls>
 * - audio/video - playbackControls → text badge
 * - no media / unknown type → null
 */
export function MediaPreview({
  media,
  fullscreenButton = false,
  playbackControls = false,
  localPlayer = false,
  imageClassName,
  className
}: MediaPreviewProps) {
  const { t } = useTranslation()
  const mediaType = detectMediaType(media ?? null)
  const src = mediaUrl(media ?? null)

  if (!src || !mediaType) return null

  if (mediaType === 'image') {
    return (
      <div className={cn('space-y-2', className)}>
        <img src={src} className={cn('max-w-[200px] rounded', imageClassName)} alt="" />
        {fullscreenButton && (
          <Button size="sm" variant="outline" onClick={() => window.api.mediaToggleFullscreen()}>
            <Maximize className="h-4 w-4 mr-1" /> {t('actions.fullscreen')}
          </Button>
        )}
      </div>
    )
  }

  if (mediaType === 'audio' || mediaType === 'video') {
    if (localPlayer) return <LocalMediaPlayer src={src} mediaType={mediaType} />
    if (playbackControls) return <MediaControls mediaType={mediaType} />
    return (
      <div className={cn('flex items-center gap-2 text-sm text-muted-foreground', className)}>
        {mediaType === 'video' ? (
          <CheckCircle className="h-4 w-4 text-success shrink-0" />
        ) : (
          <Music className="h-4 w-4 shrink-0" />
        )}
        <span className="truncate">{media}</span>
      </div>
    )
  }

  return null
}
