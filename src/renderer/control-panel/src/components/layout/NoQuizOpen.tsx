import { useTranslation } from 'react-i18next'
import { FilePlus, FileQuestion, Upload } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { EmptyState } from '@renderer/components/ui/empty-state'
import { shortcutLabel, SHORTCUTS } from '@renderer/lib/shortcuts'
import { useRecentQuizzes } from '@renderer/hooks/useRecentQuizzes'
import { useQuizFileActions } from './QuizFileActions'
import { RecentQuizzes } from './RecentQuizzes'

/** First screen of the Builder and the Runner until a quiz is open. */
export function NoQuizOpen() {
  const { t } = useTranslation()
  const { requestNew, requestOpen } = useQuizFileActions()
  const { data: recent = [] } = useRecentQuizzes()
  const hasRecent = recent.length > 0
  const kbd = (s: typeof SHORTCUTS.newQuiz) => (
    <kbd className="ml-1 rounded border border-current/30 px-1 font-sans text-xs font-normal opacity-70">
      {shortcutLabel(s, window.api.platform)}
    </kbd>
  )

  return (
    <div className="h-full overflow-y-auto">
      <div className="flex min-h-full flex-col items-center justify-center px-6 py-4">
        <EmptyState
          className={hasRecent ? 'pt-0 pb-7' : undefined}
          icon={hasRecent ? undefined : FileQuestion}
          title={t('empty.noQuizTitle')}
          description={t(hasRecent ? 'empty.noQuizShort' : 'empty.noQuizText')}
          actions={
            <>
              <Button onClick={requestNew}>
                <FilePlus /> {t('actions.newQuiz')}
                {kbd(SHORTCUTS.newQuiz)}
              </Button>
              <Button variant="outline" onClick={requestOpen}>
                <Upload /> {t('actions.loadQuiz')}
                {kbd(SHORTCUTS.openQuiz)}
              </Button>
            </>
          }
        />
        {hasRecent && <RecentQuizzes quizzes={recent} />}
      </div>
    </div>
  )
}
