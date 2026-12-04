import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import keys from '@renderer/utils/keys'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Check, GripVertical, Pencil, Plus, Shuffle, Trash2, X } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { Input } from '@renderer/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle
} from '@renderer/components/ui/dialog'
import { cn } from '@renderer/lib/utils'
import { Hint } from '@renderer/components/ui/hint'
import { useAddCategoryMutation } from '@renderer/hooks/useAddCategoryMutation'
import { useDeleteCategoryMutation } from '@renderer/hooks/useDeleteCategoryMutation'
import type { Category } from '@shared/types/quiz'

// ── Delete confirmation dialog ──────────────────────────────────

function DeleteCategoryDialog({
  open,
  category,
  onOpenChange,
  onConfirm
}: {
  open: boolean
  category: Category
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  const { t } = useTranslation()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('builder.deleteCategory')}</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {category.questionCount > 0
            ? t('builder.deleteCategoryWarning', { name: category.name, count: category.questionCount })
            : t('builder.deleteCategoryEmpty', { name: category.name })}
        </p>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>{t('actions.cancel')}</Button>
          <Button variant="destructive" onClick={() => { onConfirm(); onOpenChange(false) }}>
            {t('actions.delete')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ── Sortable category item ──────────────────────────────────────

function CategoryItem({
  category,
  isActive,
  onSelect,
  onDeleted
}: {
  category: Category
  isActive: boolean
  onSelect: () => void
  onDeleted: () => void
}) {
  const { t } = useTranslation()
  const [editing, setEditing] = useState(false)
  const [editValue, setEditValue] = useState(category.name)
  const [showDelete, setShowDelete] = useState(false)
  const deleteMutation = useDeleteCategoryMutation(category.id)
  const qc = useQueryClient()

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `category:${category.id}`
  })

  const style = { transform: CSS.Transform.toString(transform), transition }

  function commitRename() {
    const trimmed = editValue.trim()
    if (trimmed && trimmed !== category.name) window.api.categoryUpdate(category.id, trimmed)
    setEditing(false)
  }

  function cancelRename() {
    setEditValue(category.name)
    setEditing(false)
  }

  function handleDelete() {
    deleteMutation.mutate(undefined, { onSuccess: onDeleted })
  }

  return (
    <>
      <div
        ref={setNodeRef}
        style={style}
        className={cn(
          'group relative flex items-center gap-1 rounded-md px-2 text-sm transition-colors select-none',
          isActive && 'bg-primary text-primary-foreground',
          !isActive && 'hover:bg-accent',
          isDragging && 'opacity-40'
        )}
      >
        <span
          {...attributes}
          {...listeners}
          className="cursor-grab opacity-30 group-hover:opacity-60 shrink-0"
        >
          <GripVertical className="h-3.5 w-3.5" />
        </span>

        {editing ? (
          <div className="flex items-center gap-1 flex-1 py-1">
            <Input
              autoFocus
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitRename()
                if (e.key === 'Escape') cancelRename()
              }}
              aria-label={t('actions.rename')}
              className="h-6 text-xs py-0 px-1"
            />
            <Hint label={t('actions.save')}>
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={commitRename}
                className="text-success hover:text-success hover:bg-success/10"
                aria-label={t('actions.save')}
              >
                <Check className="h-3.5 w-3.5" />
              </Button>
            </Hint>
            <Hint label={t('actions.cancel')}>
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={cancelRename}
                className="text-destructive hover:text-destructive/80 hover:bg-destructive/10"
                aria-label={t('actions.cancel')}
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </Hint>
          </div>
        ) : (
          <button
            type="button"
            onClick={onSelect}
            aria-pressed={isActive}
            className="flex min-w-0 flex-1 items-center gap-1 rounded-sm py-1.5 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <span className="flex-1 truncate">{category.name}</span>
            <span className={cn('text-xs shrink-0 tabular-nums', isActive ? 'text-primary-foreground/70' : 'text-muted-foreground')}>
              {category.questionCount}
            </span>
          </button>
        )}

        {/* Shown on hover, and while anything in the row has keyboard focus so
            the actions can be reached by Tab. */}
        {!editing && (
          <div className="hidden group-hover:flex group-focus-within:flex items-center gap-0.5 shrink-0">
            <Hint label={t('actions.rename')}>
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={() => { setEditValue(category.name); setEditing(true) }}
                className={cn('hover:bg-foreground/10', isActive && 'text-primary-foreground hover:bg-primary-foreground/20')}
                aria-label={t('actions.rename')}
              >
                <Pencil className="h-3 w-3" />
              </Button>
            </Hint>
            <Hint label={t('builder.shuffleQuestions')}>
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={async () => {
                  await window.api.categoryShuffle(category.id)
                  qc.invalidateQueries({ queryKey: keys.questions(category.id) })
                }}
                className={cn('hover:bg-foreground/10', isActive && 'text-primary-foreground hover:bg-primary-foreground/20')}
                aria-label={t('builder.shuffleQuestions')}
              >
                <Shuffle className="h-3 w-3" />
              </Button>
            </Hint>
            <Hint label={t('actions.delete')}>
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={() => setShowDelete(true)}
                className={cn('text-destructive hover:bg-destructive/20', isActive && 'text-primary-foreground hover:bg-primary-foreground/20')}
                aria-label={t('actions.delete')}
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            </Hint>
          </div>
        )}
      </div>

      <DeleteCategoryDialog
        open={showDelete}
        category={category}
        onOpenChange={setShowDelete}
        onConfirm={handleDelete}
      />
    </>
  )
}

// ── Sidebar ────────────────────────────────────────────────────

interface CategorySidebarProps {
  categories: Category[]
  selectedCategoryId: number | null
  onSelect: (id: number | null) => void
  onDeleted: () => void
}

export function CategorySidebar({
  categories,
  selectedCategoryId,
  onSelect,
  onDeleted,
}: CategorySidebarProps) {
  const { t } = useTranslation()
  const addCategory = useAddCategoryMutation()
  const [addingNew, setAddingNew] = useState(false)
  const [newName, setNewName] = useState('')

  function commitAdd() {
    const trimmed = newName.trim()
    if (trimmed) addCategory.mutate(trimmed, { onSuccess: onSelect })
    setNewName('')
    setAddingNew(false)
  }

  const sortableIds = categories.map((c) => `category:${c.id}`)

  return (
    <aside className="w-56 shrink-0 border-r border-border flex flex-col overflow-hidden">
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-border px-3">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {t('actions.categories')}
        </span>
        <div className="flex items-center gap-1">
          <Hint label={t('builder.addCategory')}>
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={() => setAddingNew(true)}
              aria-label={t('builder.addCategory')}
            >
              <Plus className="h-4 w-4" />
            </Button>
          </Hint>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
        <SortableContext items={sortableIds} strategy={verticalListSortingStrategy}>
          {categories.map((cat) => (
            <CategoryItem
              key={cat.id}
              category={cat}
              isActive={selectedCategoryId === cat.id}
              onSelect={() => onSelect(cat.id)}
              onDeleted={() => {
                if (selectedCategoryId === cat.id) onSelect(null)
                onDeleted()
              }}
            />
          ))}
        </SortableContext>

        {categories.length === 0 && (
          <div className="px-2 py-3 space-y-0.5">
            <p className="text-xs font-medium text-muted-foreground">{t('builder.noCategories')}</p>
            <p className="text-xs text-muted-foreground">{t('builder.noCategoriesHint')}</p>
          </div>
        )}

        {addingNew && (
          <div className="flex items-center gap-1 px-2 py-1">
            <Input
              autoFocus
              placeholder={t('builder.addCategory')}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitAdd()
                if (e.key === 'Escape') { setAddingNew(false); setNewName('') }
              }}
              aria-label={t('builder.addCategory')}
              className="h-6 text-xs py-0 px-1"
            />
            <Hint label={t('actions.save')}>
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={commitAdd}
                className="text-success hover:text-success hover:bg-success/10"
                aria-label={t('actions.save')}
              >
                <Check className="h-3.5 w-3.5" />
              </Button>
            </Hint>
            <Hint label={t('actions.cancel')}>
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={() => { setAddingNew(false); setNewName('') }}
                className="text-destructive hover:text-destructive/80 hover:bg-destructive/10"
                aria-label={t('actions.cancel')}
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </Hint>
          </div>
        )}
      </div>
    </aside>
  )
}
