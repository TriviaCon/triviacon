import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ActiveQuestionState, TimerSoundMode, TimerState } from '@shared/types/state'
import { activeQuestionMedia, detectMediaType } from '@shared/media'
import { mediaUrl, mediaCrossOrigin } from '@shared/mediaUrl'
import { RichText } from '@shared/RichText'
import AutoFitText from './AutoFitText'
import AudioVisualizer from '@shared/AudioVisualizer'
import PieTimer from './PieTimer'

/**
 * Colour plus a symbol for each state, so a colour-blind player can still tell
 * a correct answer from a wrong one. A marked answer is a solid fill against
 * the outlined rest, which already reads without colour.
 */
function optionState(
  correct: boolean,
  marked: boolean,
  answerRevealed: boolean
): { className: string; symbol: string | null } {
  if (answerRevealed && correct) return { className: 'bg-success text-success-foreground', symbol: '✓' }
  if (answerRevealed && marked && !correct) return { className: 'bg-wrong text-wrong-foreground', symbol: '✗' }
  if (marked) return { className: 'bg-marked text-marked-foreground', symbol: null }
  return { className: 'bg-card text-card-foreground border border-border', symbol: null }
}

interface QuestionScreenProps {
  activeQuestion: ActiveQuestionState | null
  categoryName: string | null
  questionIndex: number
  currentTeamName: string | null
  timer: TimerState
  timerDuration: number
  timerSound: TimerSoundMode
}

const QuestionScreen = ({
  activeQuestion,
  categoryName,
  questionIndex,
  currentTeamName,
  timer,
  timerDuration,
  timerSound
}: QuestionScreenProps) => {
  const { t } = useTranslation()
  const audioRef = useRef<HTMLAudioElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [mediaFullscreen, setMediaFullscreen] = useState(false)
  const savedTimeRef = useRef(0)
  const savedVolumeRef = useRef(0.1)
  const savedPlayingRef = useRef(false)

  useEffect(() => {
    window.api.getDefaultVolume().then((v) => { savedVolumeRef.current = v })
  }, [])

  // Reset fullscreen and playback bookkeeping when the active question or active media changes
  const activeMedia = activeQuestionMedia(
    activeQuestion?.question.media,
    activeQuestion?.question.answerMedia,
    activeQuestion?.answerRevealed ?? false
  )
  const activeMediaFile = activeMedia.file
  useEffect(() => {
    setMediaFullscreen(false)
    savedTimeRef.current = 0
    savedPlayingRef.current = false
  }, [activeMediaFile])

  useEffect(() => {
    const cleanups: (() => void)[] = []

    cleanups.push(
      window.api.onMediaPlay(() => {
        audioRef.current?.play()
        videoRef.current?.play()
      })
    )
    cleanups.push(
      window.api.onMediaPause(() => {
        audioRef.current?.pause()
        videoRef.current?.pause()
      })
    )
    cleanups.push(
      window.api.onMediaStop(() => {
        if (audioRef.current) {
          audioRef.current.pause()
          audioRef.current.currentTime = 0
        }
        if (videoRef.current) {
          videoRef.current.pause()
          videoRef.current.currentTime = 0
        }
      })
    )
    cleanups.push(
      window.api.onMediaToggleFullscreen(() => {
        const el = audioRef.current ?? videoRef.current
        if (el) {
          savedTimeRef.current = el.currentTime
          savedVolumeRef.current = el.volume
          savedPlayingRef.current = !el.paused
        }
        setMediaFullscreen((prev) => !prev)
      })
    )
    cleanups.push(
      window.api.onMediaSeek((time: number) => {
        if (audioRef.current) audioRef.current.currentTime = time
        if (videoRef.current) videoRef.current.currentTime = time
      })
    )
    cleanups.push(
      window.api.onMediaSetVolume((volume: number) => {
        if (audioRef.current) audioRef.current.volume = volume
        if (videoRef.current) videoRef.current.volume = volume
      })
    )

    return () => cleanups.forEach((fn) => fn())
  }, [])

  useEffect(() => {
    const el = audioRef.current ?? videoRef.current
    if (!el) return

    if (savedTimeRef.current > 0) el.currentTime = savedTimeRef.current
    el.volume = savedVolumeRef.current
    if (savedPlayingRef.current) void el.play().catch(() => {})

    const report = () => {
      savedTimeRef.current = el.currentTime
      savedVolumeRef.current = el.volume
      window.api.sendMediaState({
        currentTime: el.currentTime,
        duration: el.duration || 0,
        volume: el.volume
      })
    }
    el.addEventListener('timeupdate', report)
    el.addEventListener('loadedmetadata', report)
    el.addEventListener('volumechange', report)
    report()
    return () => {
      el.removeEventListener('timeupdate', report)
      el.removeEventListener('loadedmetadata', report)
      el.removeEventListener('volumechange', report)
    }
  }, [activeMediaFile, mediaFullscreen])

  if (!activeQuestion) {
    return (
      <div className="flex items-center justify-center h-full">
        <h2 className="text-3xl text-muted-foreground">{t('gameScreen.noQuestionSelected')}</h2>
      </div>
    )
  }

  const { question, answerOptions, answerRevealed, markedAnswerId, revealedOptionIds } = activeQuestion
  const showAnswerMedia = activeMedia.slot === 'answer'
  const activeAudioOnly = showAnswerMedia
    ? (question.answerMediaAudioOnly ?? false)
    : (question.audioOnly ?? false)
  const mediaType = detectMediaType(activeMediaFile)
  const mediaSrc = mediaUrl(activeMediaFile)
  const audioOnly = activeAudioOnly && mediaType === 'video'
  const hasVisualMedia =
    mediaSrc && (mediaType === 'image' || (mediaType === 'video' && !audioOnly)) && !mediaFullscreen
  const hasAudioVisualizer = (mediaSrc && mediaType === 'audio') || audioOnly
  const hasMedia = hasVisualMedia || hasAudioVisualizer
  const type = question.type

  return (
    <>
      {/* Fullscreen media overlay */}
      {mediaFullscreen && mediaSrc && (mediaType === 'image' || (mediaType === 'video' && !audioOnly)) && (
        <div className="fixed inset-0 z-50 bg-black flex items-center justify-center">
          {mediaType === 'image' && (
            <img
              src={mediaSrc}
              className="w-full h-full object-contain"
              alt=""
            />
          )}
          {mediaType === 'video' && (
            <video
              ref={videoRef}
              src={mediaSrc}
              crossOrigin={mediaCrossOrigin(mediaSrc)}
              preload="auto"
              className="w-full h-full object-contain"
            />
          )}
        </div>
      )}

      <div className="flex flex-col h-full bg-background text-foreground">
        {/* Each part truncates within its own column, so a long category or
            team name can't run into its neighbour. */}
        <div className="flex items-center gap-6 px-6 pb-4 shrink-0 text-4xl font-semibold">
          <div className="flex min-w-0 flex-1 items-center gap-3 text-muted-foreground">
            <span className="truncate">{categoryName}</span>
            {questionIndex > 0 && <span className="shrink-0">/ #{questionIndex}</span>}
          </div>
          <div className="flex min-w-0 flex-[1.4] items-center justify-center gap-3">
            {currentTeamName && (
              <>
                <span className="shrink-0 text-muted-foreground">{t('gameScreen.answering')}</span>
                <span className="truncate text-foreground">{currentTeamName}</span>
              </>
            )}
          </div>
          {/* The timer belongs to the question, not to whoever is answering. */}
          <div className="flex flex-1 items-center justify-end">
            <PieTimer timer={timer} durationSeconds={timerDuration} timerSound={timerSound} sizeRem={3.5} />
          </div>
        </div>
        <hr className="border-border mx-6 shrink-0" />

        {mediaSrc && mediaType === 'audio' && (
          <audio ref={audioRef} src={mediaSrc} crossOrigin={mediaCrossOrigin(mediaSrc)} preload="auto" />
        )}
        {audioOnly && mediaSrc && (
          <video ref={videoRef} src={mediaSrc} crossOrigin={mediaCrossOrigin(mediaSrc)} preload="auto" className="hidden" />
        )}

        <div className="flex-1 min-h-0 flex flex-col px-6 pt-2 overflow-hidden">
          {/* Question text. With media it stays compact and caps, leaving the
              rest to the media; without media it centres in the free space. */}
          <div className={`min-h-0 flex flex-col ${hasMedia ? 'shrink-0' : 'flex-1'}`}>
            <AutoFitText
              maxRem={3.75}
              minRem={1.5}
              resetKey={question.id}
              className={`text-center [&_p]:m-0 [&_p+p]:mt-3 [overflow-wrap:anywhere] ${
                hasMedia ? 'max-h-[30vh]' : 'flex-1 min-h-0'
              }`}
            >
              <RichText html={question.text} />
            </AutoFitText>
          </div>

          {/* Media — fills the space the question leaves and shrinks first, so
              the answers keep their share */}
          {hasVisualMedia && (
            <div className="flex-1 min-h-0 flex items-center justify-center mt-2 mb-4">
              {mediaType === 'image' && (
                <img
                  src={mediaSrc!}
                  className="w-full h-full object-contain"
                  alt=""
                />
              )}
              {mediaType === 'video' && (
                <video
                  ref={videoRef}
                  src={mediaSrc!}
                  preload="auto"
                  className="w-full h-full object-contain"
                />
              )}
            </div>
          )}

          {/* Audio visualizer — fills the media zone for audio-only questions */}
          {hasAudioVisualizer && (
            <div className="flex-1 min-h-0 mt-2 mb-4 px-8">
              <AudioVisualizer audioRef={audioOnly ? videoRef : audioRef} />
            </div>
          )}

          {/* Answers. They shrink as a block to fit their share of the screen
              instead of running off the bottom; sizes inside are in em, so
              they keep their proportions while shrinking. */}
          <AutoFitText
            maxRem={3}
            minRem={1.25}
            resetKey={`${question.id}:${answerOptions.length}`}
            className="shrink-0 max-h-[40vh]"
            innerClassName="w-full"
          >
            {type === 'single-answer' && (
              <div
                className="text-[2em] font-bold text-center [&_p]:m-0"
                style={{ visibility: answerRevealed ? 'visible' : 'hidden' }}
              >
                <RichText html={answerOptions[0]?.text ?? ''} />
              </div>
            )}

            {type === 'multiple-choice' && answerOptions.length > 0 && (
              <div className="grid grid-cols-2 gap-[0.33em]">
                {answerOptions.map((opt, index) => {
                  const state = optionState(opt.correct, opt.id === markedAnswerId, answerRevealed)
                  return (
                    <div
                      key={opt.id}
                      className={`rounded-lg px-[0.4em] py-[0.3em] transition-colors flex items-center justify-center gap-[0.25em] ${state.className}`}
                    >
                      <span className="font-semibold shrink-0">
                        {String.fromCharCode(65 + index)}.
                      </span>
                      <RichText html={opt.text} className="[&_p]:m-0 min-w-0" />
                      {state.symbol && (
                        <span className="shrink-0 font-bold" aria-hidden>
                          {state.symbol}
                        </span>
                      )}
                    </div>
                  )
                })}
              </div>
            )}

            {type === 'list' && answerOptions.length > 0 && (() => {
              const isOdd = answerOptions.length % 2 !== 0
              const lastIndex = answerOptions.length - 1
              return (
                <div className="grid grid-cols-2 gap-[0.33em] text-[0.75em]">
                  {answerOptions.map((opt, index) => {
                    const found = revealedOptionIds.includes(opt.id)
                    const revealed = answerRevealed && !found
                    const visible = found || revealed
                    return (
                      <div
                        key={opt.id}
                        className={`rounded-lg px-[0.6em] py-[0.25em] font-semibold transition-colors flex items-center gap-[0.3em] ${
                          isOdd && index === lastIndex ? 'col-span-2 mx-auto min-w-[50%]' : ''
                        } ${
                          found
                            ? 'bg-success text-success-foreground'
                            : revealed
                              ? 'bg-muted text-muted-foreground'
                              : 'bg-card text-card-foreground/20 border border-border'
                        }`}
                      >
                        <span className={`shrink-0 ${!visible ? 'text-foreground' : ''}`}>{index + 1}.</span>
                        {visible && <RichText html={opt.text} className="[&_p]:m-0 min-w-0" />}
                        {found && (
                          <span className="ml-auto shrink-0 font-bold" aria-hidden>
                            ✓
                          </span>
                        )}
                      </div>
                    )
                  })}
                </div>
              )
            })()}
          </AutoFitText>
        </div>
      </div>
    </>
  )
}

export default QuestionScreen
