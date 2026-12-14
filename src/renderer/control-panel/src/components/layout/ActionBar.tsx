import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  FilePlus,
  Upload,
  Save,
  ChevronDown,
  Play,
  RotateCcw,
  Monitor,
  Maximize,
  Moon,
  Check,
  Info,
  Loader2
} from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { ConfirmDialog } from '@renderer/components/ui/confirm-dialog'
import { Hint } from '@renderer/components/ui/hint'
import { Toggle } from '@renderer/components/ui/toggle'
import { Separator } from '@renderer/components/ui/separator'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuShortcut,
  DropdownMenuTrigger
} from '@renderer/components/ui/dropdown-menu'
import { useGameState } from '@renderer/hooks/useGameState'
import { useQuizFileActions } from './QuizFileActions'
import { QuizMetaModal } from '../builder/QuizMetaModal'
import { StageBar } from '../runner/StageBar'
import { cn } from '@renderer/lib/utils'
import { useShortcut } from '@renderer/hooks/useShortcut'
import { SHORTCUTS, shortcutLabel, type Shortcut } from '@renderer/lib/shortcuts'

/** A run of related actions. Groups are told apart by a rule, not by spacing. */
const Group: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="flex items-center gap-1">{children}</div>
)

const GroupRule = () => <Separator orientation="vertical" className="mx-1 h-8" />

interface ActionBarProps {
  activeTab: string
}

const ActionBar: React.FC<ActionBarProps> = ({ activeTab }) => {
  const { t } = useTranslation()
  const [savedFlash, setSavedFlash] = useState(false)
  const [saving, setSaving] = useState<{ files: number; totalFiles: number } | null>(null)
  const [metaOpen, setMetaOpen] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const flashTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined)
  const { gameScreenDarkMode, gameScreenFullscreen, quizDirty, quizFilePath, gameStarted } =
    useGameState()

  const triggerSavedFlash = useCallback(() => {
    setSavedFlash(true)
    clearTimeout(flashTimerRef.current)
    flashTimerRef.current = setTimeout(() => setSavedFlash(false), 2000)
  }, [])

  const handleSave = () => window.api.fileSave()
  const handleSaveAs = () => window.api.fileSaveAs()

  const { requestNew, requestOpen } = useQuizFileActions()

  // Mounted on every tab (the bar itself is hidden on Settings), so these work
  // wherever the host is.
  const canSave = quizFilePath !== null && saving === null
  useShortcut(SHORTCUTS.save, handleSave, canSave)
  useShortcut(SHORTCUTS.saveAs, handleSaveAs, canSave)
  const hint = (label: string, shortcut: Shortcut) =>
    `${label} (${shortcutLabel(shortcut, window.api.platform)})`

  // Save progress is driven by main-process events so the indicator reflects
  // real per-file write progress, not just when the invoke() resolves.
  useEffect(() => {
    const unsub = window.api.onSaveProgress((event) => {
      if (event.phase === 'saving') {
        setSaving({ files: event.files, totalFiles: event.totalFiles })
        return
      }
      setSaving(null)
      if (event.phase === 'done' || event.phase === 'clean') triggerSavedFlash()
    })
    return unsub
  }, [triggerSavedFlash])

  useEffect(() => () => clearTimeout(flashTimerRef.current), [])

  return (
    <>
    {activeTab !== 'settings' && (
    <div className="flex gap-1 pt-2 px-0.5">
      {activeTab === 'builder' ? (
        <>
          {/* Save is the action of the evening, so it carries the weight; New is
              the rare, destructive one and stays quiet behind its confirm. */}
          {/* Split control: the halves keep one seam of their own so hovering
              either can't dissolve the join. */}
          {quizFilePath && (
          <>
          <Group>
            <div className="flex">
              <Button
                className="rounded-r-none bg-success text-success-foreground hover:bg-success/90"
                onClick={handleSave}
              >
                <Save />
                {t('actions.saveQuiz')}
                <kbd className="ml-1 rounded border border-success-foreground/40 px-1 font-sans text-xs font-normal opacity-80">
                  {shortcutLabel(SHORTCUTS.save, window.api.platform)}
                </kbd>
              </Button>
              <DropdownMenu>
                <Hint label={hint(t('actions.saveAs'), SHORTCUTS.saveAs)}>
                  <DropdownMenuTrigger asChild>
                    <Button
                      size="icon"
                      className="rounded-l-none border-l border-success-foreground/25 bg-success text-success-foreground hover:bg-success/90"
                      aria-label={t('actions.saveAs')}
                    >
                      <ChevronDown />
                    </Button>
                  </DropdownMenuTrigger>
                </Hint>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={handleSaveAs}>
                    <Save /> {t('actions.saveAs')}
                    <DropdownMenuShortcut>
                      {shortcutLabel(SHORTCUTS.saveAs, window.api.platform)}
                    </DropdownMenuShortcut>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </Group>

          <GroupRule />
          </>
          )}

          <Group>
            <Hint label={hint(t('actions.newQuiz'), SHORTCUTS.newQuiz)}>
              <Button variant="outline" onClick={requestNew}>
                <FilePlus /> {t('actions.newQuiz')}
              </Button>
            </Hint>
            <Hint label={hint(t('actions.loadQuiz'), SHORTCUTS.openQuiz)}>
              <Button variant="outline" onClick={requestOpen}>
                <Upload /> {t('actions.loadQuiz')}
              </Button>
            </Hint>
          </Group>

          {quizFilePath && (
            <>
              <GroupRule />
              <Group>
                <Button variant="ghost" onClick={() => setMetaOpen(true)}>
                  <Info /> {t('builder.quizInfo')}
                </Button>
              </Group>
            </>
          )}

          {/* File state — a status, not an action, so it sits out of the button
              flow at the far end and wears no button chrome. */}
          {quizFilePath && (
            <span
              className={cn(
                'ml-auto self-center inline-flex items-center gap-1.5 pr-1 text-xs font-medium transition-opacity duration-500',
                saving
                  ? 'text-muted-foreground opacity-100'
                  : savedFlash
                    ? 'text-success opacity-100'
                    : quizDirty
                      ? 'text-warning opacity-100'
                      : 'opacity-0 pointer-events-none'
              )}
            >
              {saving ? (
                <>
                  <Loader2 className="h-3 w-3 animate-spin" />{' '}
                  {t('actions.saving')} <span className="tabular-nums">{saving.files}/{saving.totalFiles}</span>
                </>
              ) : savedFlash ? (
                <><Check className="h-3 w-3" /> {t('actions.saved')}</>
              ) : (
                <><span className="h-1.5 w-1.5 rounded-full bg-warning" /> {t('actions.unsaved')}</>
              )}
            </span>
          )}
        </>
      ) : (
        <>
          <Group>
            <Button variant="outline" onClick={() => window.api.openGameScreen()}>
              <Monitor /> {t('actions.openScreen')}
            </Button>
            {/* Reset sits with Start because it undoes it, and stays available
                before Start: reopening a quiz brings last game's scores back. */}
            <div className="flex">
              {gameStarted ? (
                <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-l-md border border-r-0 border-success/50 bg-success/10 px-3 text-sm font-semibold text-success">
                  <span className="h-2 w-2 rounded-full bg-success" /> {t('runner.live')}
                </span>
              ) : (
                <Button
                  className="rounded-r-none bg-success font-semibold text-success-foreground hover:bg-success/90"
                  disabled={!quizFilePath}
                  onClick={() => window.api.startGame()}
                >
                  <Play /> {t('actions.startGame')}
                </Button>
              )}
              <DropdownMenu>
                <Hint label={t('actions.resetGame')}>
                  <DropdownMenuTrigger asChild>
                    <Button
                      size="icon"
                      className={cn(
                        'rounded-l-none border-l',
                        gameStarted
                          ? 'border border-success/50 bg-success/10 text-success hover:bg-success/20'
                          : 'border-success-foreground/25 bg-success text-success-foreground hover:bg-success/90'
                      )}
                      disabled={!quizFilePath}
                      aria-label={t('actions.resetGame')}
                    >
                      <ChevronDown />
                    </Button>
                  </DropdownMenuTrigger>
                </Hint>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem variant="destructive" onClick={() => setResetOpen(true)}>
                    <RotateCcw /> {t('actions.resetGame')}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </Group>

          <GroupRule />

          <StageBar />

          <GroupRule />

          {/* Both of these are states of the game screen, not one-shot actions,
              so they show whether they are on rather than naming the next flip. */}
          <Group>
            <Toggle
              variant="outline"
              pressed={gameScreenFullscreen}
              onPressedChange={() => window.api.toggleGameFullscreen()}
              disabled={!quizFilePath}
            >
              <Maximize /> {t('actions.fullscreen')}
            </Toggle>
            <Toggle
              variant="outline"
              pressed={gameScreenDarkMode}
              onPressedChange={() => window.api.toggleGameDarkMode()}
              disabled={!quizFilePath}
            >
              <Moon /> {t('actions.dark')}
            </Toggle>
          </Group>
        </>
      )}
    </div>
    )}

    <QuizMetaModal open={metaOpen} onOpenChange={setMetaOpen} />
    <ConfirmDialog
      open={resetOpen}
      title={t('confirm.resetGameTitle')}
      description={t('confirm.resetGame')}
      confirmLabel={t('confirm.resetGameAction')}
      destructive
      onConfirm={() => window.api.resetGame()}
      onCancel={() => setResetOpen(false)}
    />
    </>
  )
}

export default ActionBar
