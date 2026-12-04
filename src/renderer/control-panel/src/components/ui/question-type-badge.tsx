import { useTranslation } from 'react-i18next'
import { CircleDot, ListOrdered, MessageSquareText, type LucideIcon } from 'lucide-react'
import { cn } from '@renderer/lib/utils'
import type { QuestionType } from '@shared/types/quiz'

const ICONS: Record<QuestionType, LucideIcon> = {
  'single-answer': MessageSquareText,
  'multiple-choice': CircleDot,
  list: ListOrdered
}

/**
 * The three types are told apart by icon and word, not by colour, so the chip
 * reads the same in all ten themes and without colour vision.
 */
export function QuestionTypeBadge({ type, className }: { type: QuestionType; className?: string }) {
  const { t } = useTranslation()
  const Icon = ICONS[type]
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-full border border-border px-1.5 text-xs font-medium text-muted-foreground',
        className
      )}
    >
      <Icon className="h-3 w-3" aria-hidden />
      {t(`questionType.${type}`)}
    </span>
  )
}
