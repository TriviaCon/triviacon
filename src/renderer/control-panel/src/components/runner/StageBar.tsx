import { useTranslation } from 'react-i18next'
import { Image, LayoutGrid, List, MessageCircleQuestion, Trophy } from 'lucide-react'
import { ToggleGroup, ToggleGroupItem } from '@renderer/components/ui/toggle-group'
import { useGameState } from '@renderer/hooks/useGameState'
import { TruncatedText } from '@renderer/components/ui/truncated-text'
import { GamePhase } from '@shared/types/state'
import { describeStage, type StageDescription } from './runnerActions'

function useStageLabel(stage: StageDescription): string {
  const { t } = useTranslation()
  switch (stage.kind) {
    case 'splash':
      return t('runner.stage.splash')
    case 'categories':
      return t('runner.stage.categories')
    case 'questions':
      return stage.categoryName
        ? t('runner.stage.questions', { category: stage.categoryName })
        : t('runner.stage.phaseQuestions')
    case 'question': {
      const where =
        stage.questionNumber === null
          ? t('runner.stage.phaseQuestion')
          : t('runner.stage.questionNumber', { number: stage.questionNumber })
      const reveal = stage.answerRevealed
        ? t('runner.stage.answerRevealed')
        : t('runner.stage.answerHidden')
      return [stage.categoryName, where, reveal].filter(Boolean).join(' · ')
    }
    case 'ranking':
      return stage.final ? t('runner.stage.rankingFinal') : t('actions.ranking')
    default:
      return t('runner.stage.idle')
  }
}

const itemClass =
  'flex h-8 flex-none items-center gap-1.5 px-2.5 data-[state=on]:bg-success data-[state=on]:text-success-foreground [&_svg]:size-4'

/**
 * The game screen's phase is a state, so it is shown as one pressed segment
 * rather than as buttons that look the same before and after. Beside it, the
 * same state in words — category, question number, whether the answer is out.
 */
export function StageBar() {
  const { t } = useTranslation()
  const state = useGameState()
  const { phase, currentCategoryId, selectedCategoryId, selectedQuestionId } = state
  const stage = describeStage(state)
  const label = useStageLabel(stage)

  const questionsTarget = selectedCategoryId ?? currentCategoryId
  // A question already on screen keeps the segment enabled so it reads as "on",
  // not as an unavailable control.
  const canShowQuestion = selectedQuestionId !== null || phase === GamePhase.Question

  const handleChange = (next: string) => {
    // Radix reports '' when the pressed segment is clicked again; the phase
    // can't be "off", so that's a no-op.
    if (!next || next === phase) return
    if (next === GamePhase.Splash) window.api.showSplash()
    else if (next === GamePhase.Categories) window.api.showCategories()
    else if (next === GamePhase.Ranking) window.api.showRanking()
    else if (next === GamePhase.Questions && questionsTarget !== null)
      window.api.showQuestions(questionsTarget)
    else if (next === GamePhase.Question && selectedQuestionId !== null)
      window.api.showQuestion(selectedQuestionId)
  }

  const live = stage.kind !== 'idle'

  return (
    <div className="flex min-w-0 items-center gap-3">
      <ToggleGroup
        type="single"
        value={phase}
        onValueChange={handleChange}
        aria-label={t('runner.stage.label')}
        className="w-auto shrink-0"
      >
        <ToggleGroupItem value={GamePhase.Splash} className={itemClass}>
          <Image /> {t('actions.splash')}
        </ToggleGroupItem>
        <ToggleGroupItem value={GamePhase.Categories} className={itemClass}>
          <LayoutGrid /> {t('actions.categories')}
        </ToggleGroupItem>
        <ToggleGroupItem
          value={GamePhase.Questions}
          className={itemClass}
          disabled={questionsTarget === null}
        >
          <List /> {t('runner.stage.phaseQuestions')}
        </ToggleGroupItem>
        <ToggleGroupItem
          value={GamePhase.Question}
          className={itemClass}
          disabled={!canShowQuestion}
        >
          <MessageCircleQuestion /> {t('runner.stage.phaseQuestion')}
        </ToggleGroupItem>
        <ToggleGroupItem value={GamePhase.Ranking} className={itemClass}>
          <Trophy /> {t('actions.ranking')}
        </ToggleGroupItem>
      </ToggleGroup>

      <div className="min-w-0 leading-tight" aria-live="polite">
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {t('runner.stage.now')}
        </div>
        <TruncatedText
          text={label}
          className={live ? 'text-sm font-semibold' : 'text-sm text-muted-foreground'}
        />
      </div>
    </div>
  )
}
