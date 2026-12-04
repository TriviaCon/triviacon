import { useTranslation } from 'react-i18next'
import { Eye, FileAudio, FileVideo, Image, MousePointerClick } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { cn } from '@renderer/lib/utils'
import useCategoryQuestions from '@renderer/hooks/useCategoryQuestions'
import type { Category, Question } from '@shared/types/quiz'
import { QuestionTypeBadge } from '@renderer/components/ui/question-type-badge'
import { EmptyState } from '@renderer/components/ui/empty-state'
import { detectMediaType } from '@shared/media'

function MediaIcon({ media }: { media: string | null }) {
  const type = detectMediaType(media)
  if (type === 'video') return <FileVideo className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
  if (type === 'audio') return <FileAudio className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
  if (type === 'image') return <Image className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
  return null
}

function QuestionCard({
  question,
  index,
  isActive,
  isUsed,
  isOnScreen,
  onShow,
  onClick
}: {
  question: Question
  index: number
  isActive: boolean
  isUsed: boolean
  isOnScreen: boolean
  /** Set only on the previewed card that can go to the screen next. */
  onShow: (() => void) | null
  onClick: () => void
}) {
  const { t } = useTranslation()
  return (
    <div
      className={cn(
        'flex flex-col @min-[22rem]:flex-row @min-[22rem]:items-stretch rounded-md border text-sm transition-colors',
        isOnScreen
          ? 'border-success bg-success/10'
          : isActive
            ? 'border-primary bg-primary/5'
            : 'border-border bg-card hover:border-primary/40 hover:bg-accent/40',
        isUsed && !isActive && !isOnScreen && 'opacity-40'
      )}
    >
      {/* The card body is the button. Show on Screen sits beside it rather than
          inside it, since a button can't hold another button. */}
      <button
        type="button"
        onClick={onClick}
        aria-pressed={isActive}
        className="flex min-w-0 flex-1 items-stretch gap-3 rounded-md p-3 text-left outline-none select-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <span className={cn('text-2xl font-bold tabular-nums shrink-0 leading-none pt-0.5', isUsed ? 'text-muted-foreground/40' : 'text-muted-foreground')}>
          #{index + 1}
        </span>
        <span className="flex-1 min-w-0 flex flex-col justify-between gap-1.5">
          <span
            className={cn(
              'text-sm leading-snug line-clamp-2 [&_p]:m-0 [&_strong]:font-semibold [&_em]:italic [&_u]:underline',
              isUsed && 'line-through'
            )}
            dangerouslySetInnerHTML={{ __html: question.text || '&nbsp;' }}
          />
          <span className="flex items-center gap-2 flex-wrap">
            <QuestionTypeBadge type={question.type} />
            <MediaIcon media={question.media} />
          </span>
        </span>
      </button>
      {onShow && (
        <Button size="sm" className="mx-3 mb-3 shrink-0 self-start @min-[22rem]:mb-0 @min-[22rem]:ml-0 @min-[22rem]:self-center" onClick={onShow}>
          <Eye /> {t('runner.showOnScreen')}
        </Button>
      )}
      {isOnScreen && (
        <span className="mx-3 mb-3 inline-flex shrink-0 items-center gap-1.5 self-start @min-[22rem]:mb-0 @min-[22rem]:ml-0 @min-[22rem]:self-center rounded-full border border-success px-2 py-0.5 text-xs font-semibold text-success">
          <span className="h-1.5 w-1.5 rounded-full bg-success" />
          {t('runner.onScreen')}
        </span>
      )}
    </div>
  )
}

function CategorySection({
  category,
  activeQuestionId,
  usedQuestions,
  onScreenQuestionId,
  showableQuestionId,
  onShow,
  onSelect
}: {
  category: Category
  activeQuestionId: number | null
  usedQuestions: number[]
  onScreenQuestionId: number | null
  showableQuestionId: number | null
  onShow: (id: number) => void
  onSelect: (id: number) => void
}) {
  const { t } = useTranslation()
  const { data: questions = [], isSuccess } = useCategoryQuestions(category.id)
  const usedSet = new Set(usedQuestions)
  const remaining = questions.filter((q) => !usedSet.has(q.id)).length

  return (
    <div>
      <h3 className={cn(
        'text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2 px-1',
        remaining === 0 && 'line-through opacity-50'
      )}>
        {category.name}
        <span className="ml-1.5 font-normal normal-case">
          {remaining}/{questions.length}
        </span>
      </h3>
      <div className="@container space-y-1.5">
        {questions.map((q, i) => (
          <QuestionCard
            key={q.id}
            question={q}
            index={i}
            isActive={activeQuestionId === q.id}
            isUsed={usedSet.has(q.id)}
            isOnScreen={onScreenQuestionId === q.id}
            onShow={showableQuestionId === q.id ? () => onShow(q.id) : null}
            onClick={() => onSelect(q.id)}
          />
        ))}
        {isSuccess && questions.length === 0 && (
          <p className="px-1 text-sm text-muted-foreground">{t('empty.runnerCategoryEmpty')}</p>
        )}
      </div>
    </div>
  )
}

interface RunnerQuestionListProps {
  categories: Category[]
  selectedCategoryId: number | null
  activeQuestionId: number | null
  usedQuestions: number[]
  onScreenQuestionId: number | null
  showableQuestionId: number | null
  onShow: (id: number) => void
  onSelect: (id: number) => void
}

export function RunnerQuestionList({
  categories,
  selectedCategoryId,
  activeQuestionId,
  usedQuestions,
  onScreenQuestionId,
  showableQuestionId,
  onShow,
  onSelect
}: RunnerQuestionListProps) {
  const { t } = useTranslation()

  if (selectedCategoryId === null) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <EmptyState
          icon={MousePointerClick}
          title={t('empty.chooseCategoryTitle')}
          description={t('empty.chooseCategoryText')}
        />
      </div>
    )
  }

  const visibleCategories = categories.filter((c) => c.id === selectedCategoryId)

  return (
    <div className="flex-1 overflow-y-auto p-3 space-y-4">
      {visibleCategories.map((cat) => (
        <CategorySection
          key={cat.id}
          category={cat}
          activeQuestionId={activeQuestionId}
          usedQuestions={usedQuestions}
          onScreenQuestionId={onScreenQuestionId}
          showableQuestionId={showableQuestionId}
          onShow={onShow}
          onSelect={onSelect}
        />
      ))}
      {visibleCategories.length === 0 && (
        <p className="text-center text-sm text-muted-foreground py-8">{t('builder.noCategories')}</p>
      )}
    </div>
  )
}
