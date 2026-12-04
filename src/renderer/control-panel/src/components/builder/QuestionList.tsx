import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  CheckSquare,
  FolderPlus,
  FileAudio,
  FileVideo,
  GripVertical,
  Image,
  MessageSquarePlus,
  Plus,
  Square,
  X
} from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { Hint } from '@renderer/components/ui/hint'
import { NativeSelect } from '@renderer/components/ui/native-select'
import { cn } from '@renderer/lib/utils'
import { useQueryClient } from '@tanstack/react-query'
import { useAddQuestionMutation } from '@renderer/hooks/useAddQuestionMutation'
import useCategoryQuestions from '@renderer/hooks/useCategoryQuestions'
import keys from '@renderer/utils/keys'
import type { Category, Question } from '@shared/types/quiz'
import { QuestionTypeBadge } from '@renderer/components/ui/question-type-badge'
import { EmptyState } from '@renderer/components/ui/empty-state'
import { detectMediaType } from '@shared/media'
import { SHORTCUTS, shortcutLabel } from '@renderer/lib/shortcuts'

// ── Helpers ─────────────────────────────────────────────────────

function MediaIcon({ media, audioOnly }: { media: string | null; audioOnly?: boolean }) {
  const type = detectMediaType(media)
  if (type === 'video') return audioOnly
    ? <FileAudio className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
    : <FileVideo className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
  if (type === 'audio') return <FileAudio className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
  if (type === 'image') return <Image className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
  return null
}

// ── Bulk action bar ─────────────────────────────────────────────

function BulkActionBar({
  count,
  categories,
  onMove,
  onClear
}: {
  count: number
  categories: Category[]
  onMove: (targetId: number) => void
  onClear: () => void
}) {
  const { t } = useTranslation()
  const [targetId, setTargetId] = useState('')

  return (
    <div className="flex items-center gap-2 border-b border-border bg-primary/5 px-4 py-2 shrink-0">
      <span className="text-sm font-medium">{count} {t('builder.selected')}</span>
      <NativeSelect value={targetId} onChange={(e) => setTargetId(e.target.value)} className="w-48 h-7 text-xs">
        <option value="">{t('builder.moveToCategory')}</option>
        {categories.map((c) => (
          <option key={c.id} value={String(c.id)}>{c.name}</option>
        ))}
      </NativeSelect>
      <Button size="sm" variant="secondary" onClick={() => { if (targetId) { onMove(parseInt(targetId, 10)); setTargetId('') } }} disabled={!targetId}>
        {t('builder.move')}
      </Button>
      <Button size="sm" variant="ghost" onClick={onClear}>
        <X className="h-3.5 w-3.5" />
      </Button>
    </div>
  )
}

// ── Sortable question card ──────────────────────────────────────

function QuestionCard({
  question,
  index,
  isActive,
  isSelected,
  isSortable,
  onToggleSelect,
  onClick
}: {
  question: Question
  index: number
  isActive: boolean
  isSelected: boolean
  isSortable: boolean
  onToggleSelect: () => void
  onClick: () => void
}) {
  const { t } = useTranslation()
  const { attributes, listeners, setNodeRef, transform, transition, isDragging, isOver } = useSortable({
    id: `question:${question.id}`,
    disabled: !isSortable
  })

  const style = { transform: CSS.Transform.toString(transform), transition }

  return (
    <div ref={setNodeRef} style={style} className="relative">
      {isOver && (
        <div className="absolute -top-0.5 left-2 right-2 h-0.5 bg-primary rounded-full z-10" />
      )}
      <div
        className={cn(
          'group flex items-start gap-2 rounded-md border pl-3 text-sm transition-colors',
          isActive
            ? 'border-primary bg-primary/5'
            : 'border-border bg-card hover:border-primary/40 hover:bg-accent/40',
          isSelected && !isActive && 'border-primary/60 bg-primary/5',
          isDragging && 'opacity-30'
        )}
      >
        {isSortable && (
          <span
            {...attributes}
            {...listeners}
            className="mt-3.5 shrink-0 cursor-grab text-muted-foreground/30 hover:text-muted-foreground/60"
          >
            <GripVertical className="h-4 w-4" />
          </span>
        )}

        <button
          type="button"
          onClick={onToggleSelect}
          aria-pressed={isSelected}
          aria-label={t('builder.selectQuestion')}
          className="mt-3.5 shrink-0 rounded-sm text-muted-foreground outline-none hover:text-primary focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          {isSelected
            ? <CheckSquare className="h-4 w-4 text-primary" />
            : <Square className="h-4 w-4 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100" />}
        </button>

        <button
          type="button"
          onClick={onClick}
          aria-pressed={isActive}
          className="flex min-w-0 flex-1 items-baseline gap-1.5 rounded-md py-3 pr-3 text-left outline-none select-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <span className="text-xs font-semibold tabular-nums text-muted-foreground shrink-0">
            #{index + 1}
          </span>
          <QuestionTypeBadge type={question.type} />
          <MediaIcon media={question.media} audioOnly={question.audioOnly} />
          <span
            className="text-sm leading-snug line-clamp-2 [&_p]:m-0 [&_strong]:font-semibold [&_em]:italic [&_u]:underline min-w-0"
            dangerouslySetInnerHTML={{ __html: question.text || '&nbsp;' }}
          />
        </button>
      </div>
    </div>
  )
}

// ── Category question list (single category) ────────────────────

function CategoryQuestionList({
  categoryId,
  activeQuestionId,
  selectedIds,
  onToggleSelect,
  onSelectQuestion,
  onAddQuestion
}: {
  categoryId: number
  activeQuestionId: number | null
  selectedIds: Set<number>
  onToggleSelect: (id: number) => void
  onSelectQuestion: (id: number) => void
  onAddQuestion: () => void
}) {
  const { t } = useTranslation()
  const { data: questions = [], isSuccess } = useCategoryQuestions(categoryId)

  const sortableIds = questions.map((q) => `question:${q.id}`)

  return (
    <div className="flex-1 overflow-y-auto p-3 space-y-2">
      <SortableContext items={sortableIds} strategy={verticalListSortingStrategy}>
        {questions.map((q, i) => (
          <QuestionCard
            key={q.id}
            question={q}
            index={i}
            isActive={activeQuestionId === q.id}
            isSelected={selectedIds.has(q.id)}
            isSortable={true}
            onToggleSelect={() => onToggleSelect(q.id)}
            onClick={() => onSelectQuestion(q.id)}
          />
        ))}
      </SortableContext>
      {isSuccess && questions.length === 0 && (
        <EmptyState
          icon={MessageSquarePlus}
          title={t('empty.noQuestionsTitle')}
          description={t('empty.noQuestionsText', {
            shortcut: shortcutLabel(SHORTCUTS.addQuestion, window.api.platform)
          })}
          actions={
            <Button onClick={onAddQuestion}>
              <Plus /> {t('builder.addQuestion')}
            </Button>
          }
        />
      )}
    </div>
  )
}

// ── All-questions view ──────────────────────────────────────────

function AllQuestionsList({
  categories,
  activeQuestionId,
  selectedIds,
  onToggleSelect,
  onSelectQuestion,
  onAddCategory
}: {
  categories: Category[]
  activeQuestionId: number | null
  selectedIds: Set<number>
  onToggleSelect: (id: number) => void
  onSelectQuestion: (id: number) => void
  onAddCategory: () => void
}) {
  const { t } = useTranslation()
  return (
    <div className="flex-1 overflow-y-auto p-3 space-y-4">
      {categories.map((cat) => (
        <AllCategorySection
          key={cat.id}
          category={cat}
          activeQuestionId={activeQuestionId}
          selectedIds={selectedIds}
          onToggleSelect={onToggleSelect}
          onSelectQuestion={onSelectQuestion}
        />
      ))}
      {categories.length === 0 && (
        <EmptyState
          icon={FolderPlus}
          title={t('empty.noCategoriesTitle')}
          description={t('empty.noCategoriesText')}
          actions={
            <Button onClick={onAddCategory}>
              <Plus /> {t('builder.addCategory')}
            </Button>
          }
        />
      )}
    </div>
  )
}

function AllCategorySection({
  category,
  activeQuestionId,
  selectedIds,
  onToggleSelect,
  onSelectQuestion
}: {
  category: Category
  activeQuestionId: number | null
  selectedIds: Set<number>
  onToggleSelect: (id: number) => void
  onSelectQuestion: (id: number) => void
}) {
  const { data: questions = [] } = useCategoryQuestions(category.id)
  return (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2 px-1">
        {category.name} <span className="font-normal">({questions.length})</span>
      </h3>
      <div className="space-y-2">
        {questions.map((q, i) => (
          <QuestionCard
            key={q.id}
            question={q}
            index={i}
            isActive={activeQuestionId === q.id}
            isSelected={selectedIds.has(q.id)}
            isSortable={false}
            onToggleSelect={() => onToggleSelect(q.id)}
            onClick={() => onSelectQuestion(q.id)}
          />
        ))}
      </div>
    </div>
  )
}

// ── Main export ─────────────────────────────────────────────────

interface QuestionListProps {
  categories: Category[]
  selectedCategoryId: number | null
  activeQuestionId: number | null
  onSelectQuestion: (id: number | null) => void
  onAddCategory: () => void
}

export function QuestionList({
  categories,
  selectedCategoryId,
  activeQuestionId,
  onSelectQuestion,
  onAddCategory
}: QuestionListProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const addQuestion = useAddQuestionMutation(selectedCategoryId ?? 0)

  const selectedCategory = categories.find((c) => c.id === selectedCategoryId)
  const heading = selectedCategory
    ? selectedCategory.name
    : t('builder.allQuestions')

  function toggleSelect(id: number) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function handleBulkMove(targetCategoryId: number) {
    await window.api.questionsBulkMove([...selectedIds], targetCategoryId)
    setSelectedIds(new Set())
    // Invalidate all affected category question lists
    categories.forEach((c) => queryClient.invalidateQueries({ queryKey: keys.questions(c.id) }))
    queryClient.invalidateQueries({ queryKey: keys.categories() })
    if (activeQuestionId && selectedIds.has(activeQuestionId)) {
      onSelectQuestion(null)
    }
  }

  const otherCategories = categories.filter((c) => c.id !== selectedCategoryId)

  return (
    <div className="flex-1 flex flex-col min-h-0 border-r border-border">
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-border px-4">
        <h2 className="font-semibold text-sm">
          {heading}
          {selectedCategory && (
            <span className="ml-2 text-muted-foreground font-normal text-xs">
              {t('builder.questionCount', { count: selectedCategory.questionCount })}
            </span>
          )}
        </h2>
        {selectedCategoryId !== null ? (
          <Hint label={`${t('builder.addQuestion')} (${shortcutLabel(SHORTCUTS.addQuestion, window.api.platform)})`}>
            <Button
              size="sm"
              onClick={() => addQuestion.mutate(undefined, { onSuccess: onSelectQuestion })}
            >
              <Plus className="mr-1 h-3.5 w-3.5" /> {t('builder.addQuestion')}
            </Button>
          </Hint>
        ) : (
          <span className="text-[10px] text-muted-foreground">{t('builder.selectCategoryToReorder')}</span>
        )}
      </div>

      {selectedIds.size > 0 && (
        <BulkActionBar
          count={selectedIds.size}
          categories={otherCategories}
          onMove={handleBulkMove}
          onClear={() => setSelectedIds(new Set())}
        />
      )}

      {selectedCategoryId !== null ? (
        <CategoryQuestionList
          categoryId={selectedCategoryId}
          activeQuestionId={activeQuestionId}
          selectedIds={selectedIds}
          onToggleSelect={toggleSelect}
          onSelectQuestion={(id) => {
            onSelectQuestion(activeQuestionId === id ? null : id)
            setSelectedIds(new Set())
          }}
          onAddQuestion={() => addQuestion.mutate(undefined, { onSuccess: onSelectQuestion })}
        />
      ) : (
        <AllQuestionsList
          categories={categories}
          activeQuestionId={activeQuestionId}
          selectedIds={selectedIds}
          onToggleSelect={toggleSelect}
          onSelectQuestion={(id) => {
            onSelectQuestion(activeQuestionId === id ? null : id)
            setSelectedIds(new Set())
          }}
          onAddCategory={onAddCategory}
        />
      )}
    </div>
  )
}
