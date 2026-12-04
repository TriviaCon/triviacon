import { createContext, useContext, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ConfirmDialog } from '@renderer/components/ui/confirm-dialog'
import { useGameState } from '@renderer/hooks/useGameState'
import { useShortcut } from '@renderer/hooks/useShortcut'
import { SHORTCUTS } from '@renderer/lib/shortcuts'
import { needsDiscardConfirm } from '@renderer/lib/fileActions'
import { OpenProgressModal } from './OpenProgressModal'

type FileAction = 'new' | 'load'

interface QuizFileActions {
  requestNew: () => void
  requestOpen: () => void
}

const QuizFileActionsContext = createContext<QuizFileActions | null>(null)

/**
 * New and Open, shared by the toolbar, the keyboard shortcuts and the empty
 * screens, so all of them confirm and show loading progress the same way.
 */
export function QuizFileActionsProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const { quizFilePath, quizDirty } = useGameState()
  const [pending, setPending] = useState<FileAction | null>(null)
  const [progressOpen, setProgressOpen] = useState(false)

  const run = async (action: FileAction) => {
    if (action === 'new') {
      await window.api.fileNew()
      return
    }
    setProgressOpen(true)
    const result = await window.api.fileOpen()
    if (result === null) setProgressOpen(false)
  }

  const request = (action: FileAction) => {
    if (needsDiscardConfirm(quizFilePath, quizDirty)) setPending(action)
    else void run(action)
  }

  const requestNew = () => request('new')
  const requestOpen = () => request('load')
  useShortcut(SHORTCUTS.newQuiz, requestNew)
  useShortcut(SHORTCUTS.openQuiz, requestOpen)

  return (
    <QuizFileActionsContext.Provider value={{ requestNew, requestOpen }}>
      {children}
      <ConfirmDialog
        open={pending !== null}
        title={pending === 'new' ? t('actions.newQuiz') : t('actions.loadQuiz')}
        description={pending === 'new' ? t('confirm.newQuiz') : t('confirm.loadQuiz')}
        confirmLabel={pending === 'new' ? t('actions.newQuiz') : t('actions.loadQuiz')}
        onConfirm={async () => {
          const action = pending
          setPending(null)
          if (action) await run(action)
        }}
        onCancel={() => setPending(null)}
      />
      <OpenProgressModal open={progressOpen} onClose={() => setProgressOpen(false)} />
    </QuizFileActionsContext.Provider>
  )
}

export function useQuizFileActions(): QuizFileActions {
  const ctx = useContext(QuizFileActionsContext)
  if (!ctx) throw new Error('useQuizFileActions must be used inside QuizFileActionsProvider')
  return ctx
}
