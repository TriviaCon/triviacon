import { useState } from 'react'
import {
  DndContext,
  DragEndEvent,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors
} from '@dnd-kit/core'
import { arrayMove } from '@dnd-kit/sortable'
import { useQueryClient } from '@tanstack/react-query'
import { CategorySidebar } from './CategorySidebar'
import { QuestionList } from './QuestionList'
import QuestionEditor from './QuestionEditor'
import { useGameState } from '@renderer/hooks/useGameState'
import keys from '@renderer/utils/keys'
import { useAddQuestionMutation } from '@renderer/hooks/useAddQuestionMutation'
import { useShortcut } from '@renderer/hooks/useShortcut'
import { SHORTCUTS } from '@renderer/lib/shortcuts'
import { NoQuizOpen } from '../layout/NoQuizOpen'

export const BuilderView = () => {
  const { categories, quizFilePath } = useGameState()
  const queryClient = useQueryClient()

  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null)
  const [activeQuestionId, setActiveQuestionId] = useState<number | null>(null)
  const [addingCategory, setAddingCategory] = useState(false)

  function selectCategory(id: number | null) {
    setSelectedCategoryId(id)
    setActiveQuestionId(null)
  }

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))

  const addQuestion = useAddQuestionMutation(selectedCategoryId ?? 0)
  useShortcut(
    SHORTCUTS.addQuestion,
    () => addQuestion.mutate(undefined, { onSuccess: setActiveQuestionId }),
    quizFilePath !== null && selectedCategoryId !== null && !addQuestion.isPending
  )

  if (!quizFilePath) return <NoQuizOpen />

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id) return

    const activeStr = String(active.id)
    const overStr = String(over.id)

    if (activeStr.startsWith('category:') && overStr.startsWith('category:')) {
      const activeId = parseInt(activeStr.replace('category:', ''), 10)
      const overId = parseInt(overStr.replace('category:', ''), 10)
      const oldIndex = categories.findIndex((c) => c.id === activeId)
      const newIndex = categories.findIndex((c) => c.id === overId)
      if (oldIndex === -1 || newIndex === -1) return
      const reordered = arrayMove(categories, oldIndex, newIndex)
      await window.api.categoriesReorder(reordered.map((c) => c.id))
      queryClient.invalidateQueries({ queryKey: keys.categories() })
    }

    if (activeStr.startsWith('question:') && overStr.startsWith('question:') && selectedCategoryId !== null) {
      const activeQId = parseInt(activeStr.replace('question:', ''), 10)
      const overQId = parseInt(overStr.replace('question:', ''), 10)
      const questions = queryClient.getQueryData<{ id: number }[]>(keys.questions(selectedCategoryId)) ?? []
      const oldIndex = questions.findIndex((q) => q.id === activeQId)
      const newIndex = questions.findIndex((q) => q.id === overQId)
      if (oldIndex === -1 || newIndex === -1) return
      const reordered = arrayMove(questions, oldIndex, newIndex)
      await window.api.questionsReorder(reordered.map((q) => q.id))
      queryClient.invalidateQueries({ queryKey: keys.questions(selectedCategoryId) })
    }

    if (activeStr.startsWith('option:') && overStr.startsWith('option:') && activeQuestionId !== null) {
      const activeOId = parseInt(activeStr.replace('option:', ''), 10)
      const overOId = parseInt(overStr.replace('option:', ''), 10)
      const options = queryClient.getQueryData<{ id: number }[]>(keys.answerOptions(activeQuestionId)) ?? []
      const oldIndex = options.findIndex((o) => o.id === activeOId)
      const newIndex = options.findIndex((o) => o.id === overOId)
      if (oldIndex === -1 || newIndex === -1) return
      const reordered = arrayMove(options, oldIndex, newIndex)
      await window.api.answerOptionsReorder(reordered.map((o) => o.id))
      queryClient.invalidateQueries({ queryKey: keys.answerOptions(activeQuestionId) })
    }
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <div className="w-full h-full flex overflow-hidden">
        <CategorySidebar
          categories={categories}
          selectedCategoryId={selectedCategoryId}
          onSelect={selectCategory}
          onDeleted={() => queryClient.invalidateQueries({ queryKey: keys.categories() })}
          addingNew={addingCategory}
          onAddingNewChange={setAddingCategory}
        />

        <QuestionList
          categories={categories}
          selectedCategoryId={selectedCategoryId}
          activeQuestionId={activeQuestionId}
          onSelectQuestion={setActiveQuestionId}
          onAddCategory={() => setAddingCategory(true)}
        />

        {activeQuestionId !== null && (
          <div className="flex-1 min-w-0 border-l border-border overflow-hidden">
            <QuestionEditor
              id={activeQuestionId}
              onDelete={() => setActiveQuestionId(null)}
              onNavigate={setActiveQuestionId}
            />
          </div>
        )}
      </div>

    </DndContext>
  )
}
