import { createContext, useContext, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { ConfirmDialog } from '@renderer/components/ui/confirm-dialog'
import { useGameState } from '@renderer/hooks/useGameState'
import { useShortcut } from '@renderer/hooks/useShortcut'
import { SHORTCUTS } from '@renderer/lib/shortcuts'
import keys from '@renderer/utils/keys'
import { needsDiscardConfirm } from '@renderer/lib/fileActions'
import { OpenProgressModal } from './OpenProgressModal'

type FileAction = { type: 'new' } | { type: 'load' } | { type: 'recent'; id: string }

interface QuizFileActions {
  requestNew: () => void
  requestOpen: () => void
  requestOpenRecent: (id: string) => void
}

const QuizFileActionsContext = createContext<QuizFileActions | null>(null)

/**
 * New and Open, shared by the toolbar, the keyboard shortcuts and the empty
 * screens, so all of them confirm and show loading progress the same way.
 */
export function QuizFileActionsProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { quizFilePath, quizDirty } = useGameState()
  const [pending, setPending] = useState<FileAction | null>(null)
  const [progressOpen, setProgressOpen] = useState(false)

  const run = async (action: FileAction) => {
    if (action.type === 'new') {
      await window.api.fileNew()
      return
    }
    setProgressOpen(true)
    try {
      const result = await (action.type === 'recent'
        ? window.api.fileOpenRecent(action.id)
        : window.api.fileOpen())
      if (result === null) setProgressOpen(false)
    } finally {
      // A file that vanished since the list was drawn should now read as missing.
      void queryClient.invalidateQueries({ queryKey: keys.recentQuizzes() })
    }
  }

  const request = (action: FileAction) => {
    if (needsDiscardConfirm(quizFilePath, quizDirty)) setPending(action)
    else void run(action)
  }

  const requestNew = () => request({ type: 'new' })
  const requestOpen = () => request({ type: 'load' })
  const requestOpenRecent = (id: string) => request({ type: 'recent', id })
  useShortcut(SHORTCUTS.newQuiz, requestNew)
  useShortcut(SHORTCUTS.openQuiz, requestOpen)

  return (
    <QuizFileActionsContext.Provider value={{ requestNew, requestOpen, requestOpenRecent }}>
      {children}
      <ConfirmDialog
        open={pending !== null}
        title={pending?.type === 'new' ? t('actions.newQuiz') : t('actions.loadQuiz')}
        description={pending?.type === 'new' ? t('confirm.newQuiz') : t('confirm.loadQuiz')}
        confirmLabel={pending?.type === 'new' ? t('actions.newQuiz') : t('actions.loadQuiz')}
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
