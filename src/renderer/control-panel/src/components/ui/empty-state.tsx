import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@renderer/lib/utils'

/**
 * What a blank area is for and how to fill it, instead of empty space or a
 * lone line of grey text. `compact` fits a sidebar or a table row.
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  actions,
  compact = false,
  className
}: {
  icon?: LucideIcon
  title: string
  description?: ReactNode
  actions?: ReactNode
  compact?: boolean
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center text-center',
        compact ? 'gap-1.5 px-3 py-6' : 'gap-3 px-6 py-12',
        className
      )}
    >
      {Icon && (
        <div
          className={cn(
            'flex items-center justify-center rounded-full bg-muted text-muted-foreground',
            compact ? 'h-9 w-9' : 'h-14 w-14'
          )}
        >
          <Icon className={compact ? 'h-4 w-4' : 'h-7 w-7'} aria-hidden />
        </div>
      )}
      <h3 className={cn('font-semibold text-balance', compact ? 'text-sm' : 'text-lg')}>{title}</h3>
      {description && (
        <p
          className={cn(
            'text-muted-foreground text-balance',
            compact ? 'max-w-56 text-xs' : 'max-w-md text-sm'
          )}
        >
          {description}
        </p>
      )}
      {actions && <div className="mt-1 flex flex-wrap justify-center gap-2">{actions}</div>}
    </div>
  )
}
