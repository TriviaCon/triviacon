import { useTranslation } from 'react-i18next'
import { TriangleAlert, X } from 'lucide-react'
import type { RecentQuiz } from '@shared/types/quiz'
import { Button } from '@renderer/components/ui/button'
import { Hint } from '@renderer/components/ui/hint'
import { useClearRecentQuizzes, useRemoveRecentQuiz } from '@renderer/hooks/useRecentQuizzes'
import { cn } from '@renderer/lib/utils'
import { useQuizFileActions } from './QuizFileActions'

function RecentQuizRow({ quiz }: { quiz: RecentQuiz }) {
  const { t } = useTranslation()
  const { requestOpenRecent } = useQuizFileActions()
  const remove = useRemoveRecentQuiz()
  const title = quiz.name.trim() || t('recent.untitled')

  return (
    <li
      className={cn(
        'flex items-center border-t border-border first:border-t-0',
        !quiz.missing && 'hover:bg-accent focus-within:bg-accent'
      )}
    >
      <button
        type="button"
        aria-disabled={quiz.missing}
        onClick={() => {
          if (!quiz.missing) requestOpenRecent(quiz.id)
        }}
        className={cn(
          'min-w-0 flex-1 rounded-md py-2.5 pr-1 pl-3.5 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset',
          quiz.missing && 'cursor-default'
        )}
      >
        <span className="flex items-baseline justify-between gap-4">
          <Hint label={title}>
            <span
              className={cn(
                'truncate text-sm font-medium',
                quiz.missing && 'text-muted-foreground'
              )}
            >
              {title}
            </span>
          </Hint>
          {quiz.missing ? (
            <span className="inline-flex shrink-0 items-center gap-1 text-xs text-warning">
              <TriangleAlert className="size-3" aria-hidden /> {t('recent.missing')}
            </span>
          ) : (
            <span className="shrink-0 text-xs text-muted-foreground">
              {t('recent.categoryCount', { count: quiz.categoryCount })}
              {' · '}
              {t('builder.questionCount', { count: quiz.questionCount })}
            </span>
          )}
        </span>
        <span className="mt-0.5 flex items-baseline justify-between gap-4 text-xs text-muted-foreground">
          <span className="truncate">{quiz.author.trim() || t('recent.noAuthor')}</span>
          <Hint label={<span className="break-all">{quiz.fullPath}</span>}>
            <span className="max-w-[60%] shrink-0 truncate">{quiz.fileName}</span>
          </Hint>
        </span>
      </button>
      <Hint label={t('recent.remove')}>
        <Button
          variant="ghost"
          size="icon"
          className="mr-1.5 size-8 text-muted-foreground"
          aria-label={t('recent.removeNamed', { name: title })}
          onClick={() => remove.mutate(quiz.id)}
        >
          <X />
        </Button>
      </Hint>
    </li>
  )
}

export function RecentQuizzes({ quizzes }: { quizzes: RecentQuiz[] }) {
  const { t } = useTranslation()
  const clear = useClearRecentQuizzes()

  return (
    <section className="w-full max-w-xl">
      <div className="mb-2 flex items-center justify-between">
        <h4 className="text-sm font-semibold">{t('recent.title')}</h4>
        <Button
          variant="ghost"
          size="xs"
          className="text-muted-foreground"
          onClick={() => clear.mutate()}
        >
          {t('recent.clear')}
        </Button>
      </div>
      <ul className="overflow-hidden rounded-lg border border-border">
        {quizzes.map((quiz) => (
          <RecentQuizRow key={quiz.id} quiz={quiz} />
        ))}
      </ul>
    </section>
  )
}
