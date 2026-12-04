import { useCallback, useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ConfirmDialog } from '@renderer/components/ui/confirm-dialog'
import { useTranslation } from 'react-i18next'
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  CloudUpload,
  Copy,
  GripVertical,
  MoreHorizontal,
  Trash2,
  Volume2
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@renderer/components/ui/dropdown-menu'
import useCategoryQuestions from '@renderer/hooks/useCategoryQuestions'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Button } from '@renderer/components/ui/button'
import { Hint } from '@renderer/components/ui/hint'
import { Label } from '@renderer/components/ui/label'
import { Switch } from '@renderer/components/ui/switch'
import { Card, CardContent } from '@renderer/components/ui/card'
import { ToggleGroup, ToggleGroupItem } from '@renderer/components/ui/toggle-group'
import { RichTextEditor } from '@renderer/components/ui/rich-text-editor'
import { richTextToPlain } from '@shared/RichText'
import { cn } from '@renderer/lib/utils'
import { useQuestion } from '@renderer/hooks/useQuestion'
import { AnswerOption, Question } from '@shared/types/quiz'
import { useUpdateQuestionMutation } from '@renderer/hooks/useUpdateQuestionMutation'
import { useAnswerOptions } from '@renderer/hooks/useAnswerOptions'
import { useUpdateAnswerOptionMutation } from '@renderer/hooks/useUpdateAnswerOptionMutation'
import { useDeleteAnswerOptionMutation } from '@renderer/hooks/useDeleteAnswerOptionMutation'
import { useAddAnswerOptionMutation } from '@renderer/hooks/useAddAnswerOptionMutation'
import { useDeleteQuestionMutation } from '@renderer/hooks/useDeleteQuestionMutation'
import { QueryLoading, QueryError } from '@renderer/components/ui/query-state'
import { MediaPreview } from '@renderer/components/ui/media-preview'
import { detectMediaType, mediaDisplayName } from '@shared/media'
import { mediaUrl } from '@shared/mediaUrl'
import { probeVideoTrack } from '@renderer/lib/mediaProbe'
import { usePairQueryState } from '@renderer/hooks/usePairQueryState'
import { useMediaDrop } from '@renderer/hooks/useMediaDrop'
import keys from '@renderer/utils/keys'

/**
 * Single-answer editor. The question has exactly one answer option, which
 * IS the answer (no "correct" checkbox). The option is created lazily on
 * first edit so a brand-new question doesn't carry an empty option.
 */
const SingleAnswerField = ({
  questionId,
  option,
  onRefetch
}: {
  questionId: number
  option: AnswerOption | undefined
  onRefetch: () => void
}) => {
  const { t } = useTranslation()
  const updateOption = useUpdateAnswerOptionMutation(questionId)
  const creatingRef = useRef(false)

  const handleChange = async (html: string) => {
    if (option) {
      updateOption.mutate({ id: option.id, text: html, correct: true })
    } else if (!creatingRef.current) {
      creatingRef.current = true
      await window.api.answerOptionCreate(questionId, html, true, 0)
      onRefetch()
      creatingRef.current = false
    }
  }

  return (
    <RichTextEditor
      key={`single-${questionId}`}
      value={option?.text ?? ''}
      onChange={handleChange}
      ariaLabel={t('builder.answer')}
    />
  )
}

/**
 * One answer-option row, with a drag handle for reordering. Order is
 * purely presentational — it never affects grading, which is always the
 * host's live call.
 */
const AnswerOptionRow = ({
  option,
  index,
  withCorrect,
  onToggleCorrect,
  onChangeText,
  onDelete,
  onEnter,
  autoFocus
}: {
  option: AnswerOption
  index: number
  withCorrect: boolean
  onToggleCorrect: () => void
  onChangeText: (html: string) => void
  onDelete: () => void
  onEnter: () => void
  autoFocus: boolean
}) => {
  const { t } = useTranslation()
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `option:${option.id}`
  })
  const style = { transform: CSS.Transform.toString(transform), transition }
  const label = withCorrect ? `${String.fromCharCode(65 + index)}.` : `${index + 1}.`

  return (
    <div
      ref={setNodeRef}
      style={style}
      data-option-id={option.id}
      className={cn('flex items-start gap-2', isDragging && 'opacity-30')}
    >
      <span
        {...attributes}
        {...listeners}
        className="mt-2.5 shrink-0 cursor-grab text-muted-foreground/30 hover:text-muted-foreground/60"
      >
        <GripVertical className="h-4 w-4" />
      </span>
      {withCorrect && (
        <Hint label={t('builder.correctAnswer')}>
          <input
            type="radio"
            name={`correct-answer-${option.questionId}`}
            checked={option.correct}
            onChange={onToggleCorrect}
            aria-label={`${t('builder.correctAnswer')} ${label}`}
            className="h-4 w-4 border-input mt-2.5"
          />
        </Hint>
      )}
      <Label className="font-semibold shrink-0 mt-2">{label}</Label>
      <RichTextEditor
        key={option.id}
        value={option.text}
        onChange={onChangeText}
        ariaLabel={`${t('builder.answer')} ${label}`}
        className="flex-1"
        autoFocus={autoFocus}
        onEnter={onEnter}
      />
      <Hint label={t('builder.deleteAnswer')}>
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8 shrink-0 mt-1 text-destructive border-destructive/50 hover:bg-destructive/10"
          onClick={onDelete}
          aria-label={`${t('builder.deleteAnswer')} ${label}`}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </Hint>
    </div>
  )
}

const QuestionEditor = ({
  id,
  onDelete,
  onNavigate
}: {
  id: number
  onDelete?: () => void
  /** Open another question in the editor (step, or a fresh duplicate). */
  onNavigate: (id: number) => void
}) => {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const question = useQuestion(id)
  const answerOptions = useAnswerOptions(id)
  const siblings = useCategoryQuestions(question.data?.categoryId ?? 0)
  const [focusOptionId, setFocusOptionId] = useState<number | null>(null)
  const [duplicating, setDuplicating] = useState(false)
  const addOption = useAddAnswerOptionMutation(id)
  const updateOption = useUpdateAnswerOptionMutation(id)
  const deleteOption = useDeleteAnswerOptionMutation(id)
  const updateQuestionMutation = useUpdateQuestionMutation(id, question.data?.categoryId)
  const deleteQuestionMutation = useDeleteQuestionMutation(question.data?.categoryId ?? 0)
  const [deleting, setDeleting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const update = (q: Partial<Question>) => updateQuestionMutation.mutate(q)

  const refetchQuestion = useCallback(() => {
    question.refetch()
    if (question.data?.categoryId !== undefined) {
      qc.invalidateQueries({ queryKey: keys.questions(question.data.categoryId) })
    }
  }, [question, qc])

  const attachPrimary = useCallback((path: string) => window.api.mediaAttachFile(id, path), [id])
  const attachAnswer = useCallback((path: string) => window.api.answerMediaAttachFile(id, path), [id])

  // Layer 2 of the webm fix (#76): a container we classify as video (webm, mp4,
  // mov) may actually hold audio only — webm most of all, since it shares one
  // extension for both. On attach we probe the file's real tracks; a track-less
  // file defaults to the audio-visualiser presentation, and a read-only hint
  // mirrors that so the host can see why the picture is hidden.
  const [noVideoTrack, setNoVideoTrack] = useState({ primary: false, answer: false })

  const handleAttached = useCallback(
    async (slot: 'primary' | 'answer') => {
      const { data } = await question.refetch()
      if (data?.categoryId !== undefined) {
        qc.invalidateQueries({ queryKey: keys.questions(data.categoryId) })
      }
      const file = slot === 'primary' ? data?.media : data?.answerMedia
      if (!file || detectMediaType(file) !== 'video') return
      const url = mediaUrl(file)
      if (!url) return
      // Only act on a definite "no video track" — leave the presentation alone
      // when the file has footage or the probe can't decide.
      if ((await probeVideoTrack(url)) !== false) return
      update(slot === 'primary' ? { audioOnly: true } : { answerMediaAudioOnly: true })
    },
    [question, qc, update]
  )

  const attachPrimaryDone = useCallback(() => handleAttached('primary'), [handleAttached])
  const attachAnswerDone = useCallback(() => handleAttached('answer'), [handleAttached])

  const primaryDrop = useMediaDrop(!!question.data?.media, attachPrimary, attachPrimaryDone)
  const answerDrop = useMediaDrop(!!question.data?.answerMedia, attachAnswer, attachAnswerDone)

  // Keep the "no video track" hint in sync with whatever is currently attached,
  // including a file loaded from disk (which never goes through handleAttached).
  const primaryMedia = question.data?.media ?? null
  const answerMedia = question.data?.answerMedia ?? null

  useEffect(() => {
    const url = primaryMedia && detectMediaType(primaryMedia) === 'video' ? mediaUrl(primaryMedia) : null
    if (!url) {
      setNoVideoTrack((s) => (s.primary ? { ...s, primary: false } : s))
      return
    }
    let cancelled = false
    probeVideoTrack(url).then((hasVideo) => {
      if (!cancelled) setNoVideoTrack((s) => ({ ...s, primary: hasVideo === false }))
    })
    return () => {
      cancelled = true
    }
  }, [primaryMedia])

  useEffect(() => {
    const url = answerMedia && detectMediaType(answerMedia) === 'video' ? mediaUrl(answerMedia) : null
    if (!url) {
      setNoVideoTrack((s) => (s.answer ? { ...s, answer: false } : s))
      return
    }
    let cancelled = false
    probeVideoTrack(url).then((hasVideo) => {
      if (!cancelled) setNoVideoTrack((s) => ({ ...s, answer: hasVideo === false }))
    })
    return () => {
      cancelled = true
    }
  }, [answerMedia])

  const guard = usePairQueryState(question, answerOptions)
  if (!guard.ok) {
    if (guard.loading) return <QueryLoading label={t('builder.loadingQuestion')} />
    if (guard.errorMessage) return <QueryError message={guard.errorMessage} />
    return null
  }

  const type = question.data!.type
  const options = answerOptions.data!
  const questionLength = richTextToPlain(question.data!.text).length
  const categoryId = question.data!.categoryId

  const siblingIds = (siblings.data ?? []).map((q) => q.id)
  const position = siblingIds.indexOf(id)
  const prevId = position > 0 ? siblingIds[position - 1] : null
  const nextId = position >= 0 && position < siblingIds.length - 1 ? siblingIds[position + 1] : null

  const handleDuplicate = async () => {
    setDuplicating(true)
    try {
      const newId = await window.api.questionDuplicate(id)
      await qc.invalidateQueries({ queryKey: keys.questions(categoryId) })
      if (newId !== null) onNavigate(newId)
    } finally {
      setDuplicating(false)
    }
  }

  const addOptionAndFocus = (correct: boolean) =>
    addOption.mutate(correct, { onSuccess: (newId) => setFocusOptionId(newId) })

  // Enter moves to the next option, and past the last one starts a new option,
  // so a list of answers is typed without reaching for the mouse.
  const handleOptionEnter = (index: number, withCorrect: boolean) => {
    const next = options[index + 1]
    if (!next) {
      addOptionAndFocus(!withCorrect)
      return
    }
    const field = document.querySelector<HTMLElement>(
      `[data-option-id="${next.id}"] [contenteditable="true"]`
    )
    field?.focus()
  }

  const handleDeleteQuestion = async () => {
    setDeleting(true)
    try {
      await deleteQuestionMutation.mutateAsync(id)
      onDelete?.()
    } finally {
      setDeleting(false)
    }
  }

  const handleTypeChange = (newType: string) => {
    if (!newType || newType === type) return
    update({ type: newType as Question['type'] })
    if (newType === 'single-answer' && options.length > 0) {
      // Collapse to one option: keep the first correct one (else the first),
      // force it correct, delete the rest.
      const keep = options.find((o) => o.correct) ?? options[0]
      options.filter((o) => o.id !== keep.id).forEach((o) => deleteOption.mutate(o.id))
      if (!keep.correct) updateOption.mutate({ id: keep.id, correct: true })
    }
    if (newType === 'multiple-choice') {
      // Multiple-choice needs at least two options to be a meaningful choice.
      for (let i = options.length; i < 2; i++) addOption.mutate(false)
    }
    if (newType === 'list') {
      // Every list item is a correct answer — no single/multiple-choice
      // distinction survives the conversion.
      options.filter((o) => !o.correct).forEach((o) => updateOption.mutate({ id: o.id, correct: true }))
    }
  }

  const multipleChoiceInvalid =
    type === 'multiple-choice' && (options.length < 2 || !options.some((o) => o.correct))

  const renderOptionList = (withCorrect: boolean) => (
    <Card>
      <CardContent className="py-2 px-3">
        <div className="flex items-center justify-between mb-2">
          <h6 className="text-sm font-semibold">
            {withCorrect ? t('builder.answerOptions') : t('builder.answers')}
          </h6>
          <Button size="sm" onClick={() => addOptionAndFocus(!withCorrect)}>
            {t('builder.addAnswer')}
          </Button>
        </div>
        {withCorrect && multipleChoiceInvalid && (
          <p className="flex items-center gap-1.5 text-xs text-warning mb-2">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            {t('builder.multipleChoiceInvalidWarning')}
          </p>
        )}
        <SortableContext
          items={options.map((o) => `option:${o.id}`)}
          strategy={verticalListSortingStrategy}
        >
          <div className="space-y-2">
            {options.map((opt, index) => (
              <AnswerOptionRow
                key={opt.id}
                option={opt}
                index={index}
                withCorrect={withCorrect}
                onToggleCorrect={() => {
                  options
                    .filter((o) => o.correct && o.id !== opt.id)
                    .forEach((o) => updateOption.mutate({ id: o.id, correct: false }))
                  updateOption.mutate({ id: opt.id, correct: true })
                }}
                onChangeText={(html) => updateOption.mutate({ id: opt.id, text: html })}
                onDelete={() => deleteOption.mutate(opt.id)}
                onEnter={() => handleOptionEnter(index, withCorrect)}
                autoFocus={opt.id === focusOptionId}
              />
            ))}
          </div>
        </SortableContext>
      </CardContent>
    </Card>
  )

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Fixed while the fields scroll: where you are, and the moves you make
          between questions. Delete sits in the menu, away from the typing. */}
      <div className="flex h-10 shrink-0 items-center gap-1 border-b border-border px-4">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {position >= 0
            ? t('builder.questionPosition', { number: position + 1, total: siblingIds.length })
            : t('builder.question')}
        </span>
        <Hint label={t('builder.previousQuestion')}>
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={prevId === null}
            onClick={() => prevId !== null && onNavigate(prevId)}
            aria-label={t('builder.previousQuestion')}
          >
            <ChevronUp />
          </Button>
        </Hint>
        <Hint label={t('builder.nextQuestion')}>
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={nextId === null}
            onClick={() => nextId !== null && onNavigate(nextId)}
            aria-label={t('builder.nextQuestion')}
          >
            <ChevronDown />
          </Button>
        </Hint>
        <div className="flex-1" />
        <Button variant="outline" size="sm" onClick={handleDuplicate} disabled={duplicating}>
          <Copy /> {t('builder.duplicateQuestion')}
        </Button>
        {onDelete && (
          <DropdownMenu>
            <Hint label={t('builder.moreActions')}>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-sm" aria-label={t('builder.moreActions')}>
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
            </Hint>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                variant="destructive"
                disabled={deleting}
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 /> {t('builder.deleteQuestion')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <Label>{t('builder.question')}</Label>
          <Hint label={t('builder.questionLengthHint')}>
            <span
              className={`text-xs tabular-nums ${
                questionLength >= 300
                  ? 'text-destructive'
                  : questionLength >= 200
                    ? 'text-warning'
                    : 'text-muted-foreground'
              }`}
            >
              {questionLength}
            </span>
          </Hint>
        </div>
        {/* A fresh question opens ready to type into. */}
        <RichTextEditor
          key={`q-${id}`}
          value={question.data!.text}
          onChange={(html) => update({ text: html })}
          ariaLabel={t('builder.question')}
          autoFocus={richTextToPlain(question.data!.text).trim() === ''}
        />
      </div>

      <div className="space-y-1">
        <Label htmlFor="questionType">{t('builder.type')}</Label>
        <ToggleGroup id="questionType" type="single" value={type} onValueChange={handleTypeChange}>
          <ToggleGroupItem value="single-answer">{t('builder.typeSingle')}</ToggleGroupItem>
          <ToggleGroupItem value="multiple-choice">{t('builder.typeMultiple')}</ToggleGroupItem>
          <ToggleGroupItem value="list">{t('builder.typeList')}</ToggleGroupItem>
        </ToggleGroup>
      </div>

      <Card
        className={primaryDrop.dragOver ? 'border-dashed border-primary border-2' : ''}
        {...primaryDrop.dropProps}
      >
        <CardContent className="py-2 px-3 space-y-2">
          <div className="flex items-baseline gap-2">
            <h6 className="text-sm font-semibold shrink-0">{t('builder.media')}</h6>
            {question.data!.media && (
              <span className="text-sm text-muted-foreground truncate">
                {mediaDisplayName(question.data!.media) ?? question.data!.media}
              </span>
            )}
          </div>
          {primaryDrop.dropError && (
            <p className="text-sm text-destructive">{primaryDrop.dropError}</p>
          )}
          {question.data!.media ? (
            <>
              <div className="flex items-center gap-3">
                <div className="flex-1 border border-border rounded p-2">
                  <MediaPreview media={question.data!.media} localPlayer />
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      const path = await window.api.mediaPickFile(id)
                      if (path) handleAttached('primary')
                    }}
                  >
                    {t('actions.change')}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-destructive border-destructive/50 hover:bg-destructive/10"
                    aria-label={t('builder.removeMedia')}
                    onClick={async () => {
                      await window.api.mediaRemoveFile(id)
                      refetchQuestion()
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              {detectMediaType(question.data!.media) === 'video' && (
                <>
                  <div className="flex items-center gap-2">
                    <Switch
                      id={`audio-only-${id}`}
                      checked={question.data!.audioOnly ?? false}
                      onCheckedChange={(checked) => update({ audioOnly: checked })}
                    />
                    <Label
                      htmlFor={`audio-only-${id}`}
                      className="text-sm font-normal text-muted-foreground cursor-pointer"
                    >
                      <Volume2 className="h-4 w-4" />
                      {t('builder.audioOnly')}
                    </Label>
                  </div>
                  {noVideoTrack.primary && (
                    <p className="text-xs text-muted-foreground pl-1">
                      {t('builder.noVideoTrack')}
                    </p>
                  )}
                </>
              )}
            </>
          ) : (
            <Button
              variant="outline"
              className="w-full"
              onClick={async () => {
                const path = await window.api.mediaPickFile(id)
                if (path) handleAttached('primary')
              }}
            >
              <CloudUpload className="mr-2 h-4 w-4" /> {t('builder.attachMedia')}
            </Button>
          )}
        </CardContent>
      </Card>

      <Card
        className={answerDrop.dragOver ? 'border-dashed border-primary border-2' : ''}
        {...answerDrop.dropProps}
      >
        <CardContent className="py-2 px-3 space-y-2">
          <div className="flex items-baseline gap-2">
            <h6 className="text-sm font-semibold shrink-0">{t('builder.answerMedia')}</h6>
            {question.data!.answerMedia && (
              <span className="text-sm text-muted-foreground truncate">
                {mediaDisplayName(question.data!.answerMedia) ?? question.data!.answerMedia}
              </span>
            )}
          </div>
          {answerDrop.dropError && (
            <p className="text-sm text-destructive">{answerDrop.dropError}</p>
          )}
          {question.data!.answerMedia ? (
            <>
              <div className="flex items-center gap-3">
                <div className="flex-1 border border-border rounded p-2">
                  <MediaPreview media={question.data!.answerMedia} localPlayer />
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      const path = await window.api.answerMediaPickFile(id)
                      if (path) handleAttached('answer')
                    }}
                  >
                    {t('actions.change')}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-destructive border-destructive/50 hover:bg-destructive/10"
                    aria-label={t('builder.removeAnswerMedia')}
                    onClick={async () => {
                      await window.api.answerMediaRemoveFile(id)
                      refetchQuestion()
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              {detectMediaType(question.data!.answerMedia) === 'video' && (
                <>
                  <div className="flex items-center gap-2">
                    <Switch
                      id={`answer-audio-only-${id}`}
                      checked={question.data!.answerMediaAudioOnly ?? false}
                      onCheckedChange={(checked) => update({ answerMediaAudioOnly: checked })}
                    />
                    <Label
                      htmlFor={`answer-audio-only-${id}`}
                      className="text-sm font-normal text-muted-foreground cursor-pointer"
                    >
                      <Volume2 className="h-4 w-4" />
                      {t('builder.audioOnly')}
                    </Label>
                  </div>
                  {noVideoTrack.answer && (
                    <p className="text-xs text-muted-foreground pl-1">
                      {t('builder.noVideoTrack')}
                    </p>
                  )}
                </>
              )}
            </>
          ) : (
            <Button
              variant="outline"
              className="w-full"
              onClick={async () => {
                const path = await window.api.answerMediaPickFile(id)
                if (path) handleAttached('answer')
              }}
            >
              <CloudUpload className="mr-2 h-4 w-4" /> {t('builder.attachAnswerMedia')}
            </Button>
          )}
        </CardContent>
      </Card>

      {type === 'single-answer' ? (
        <Card>
          <CardContent className="py-2 px-3 space-y-2">
            <h6 className="text-sm font-semibold">{t('builder.answer')}</h6>
            <SingleAnswerField
              questionId={id}
              option={options[0]}
              onRefetch={answerOptions.refetch}
            />
          </CardContent>
        </Card>
      ) : (
        renderOptionList(type === 'multiple-choice')
      )}

      <Card>
        <CardContent className="py-2 px-3 space-y-2">
          <div>
            <h6 className="text-sm font-semibold">{t('builder.notes')}</h6>
            <p className="text-xs text-muted-foreground">{t('builder.notesHint')}</p>
          </div>
          <RichTextEditor
            key={`notes-${id}`}
            value={question.data!.notes ?? ''}
            onChange={(html) => update({ notes: html })}
            ariaLabel={t('builder.notes')}
          />
        </CardContent>
      </Card>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title={t('confirm.deleteQuestionTitle')}
        description={t('confirm.deleteQuestion')}
        confirmLabel={t('actions.delete')}
        destructive
        onConfirm={handleDeleteQuestion}
        onCancel={() => setConfirmDelete(false)}
      />
      <ConfirmDialog
        open={primaryDrop.replaceOpen}
        title={t('builder.replaceMediaTitle')}
        description={t('builder.replaceMedia')}
        onConfirm={primaryDrop.confirmReplace}
        onCancel={primaryDrop.cancelReplace}
      />
      <ConfirmDialog
        open={answerDrop.replaceOpen}
        title={t('builder.replaceMediaTitle')}
        description={t('builder.replaceMedia')}
        onConfirm={answerDrop.confirmReplace}
        onCancel={answerDrop.cancelReplace}
      />
    </div>
  )
}

export default QuestionEditor
