'use client'

import { useTranslations } from 'next-intl'
import { Field, MiniButton } from '@/features/lessons/components/draft-fields'
import { MAX_CHOICES, MIN_CHOICES, type EditQuestion } from '@/features/lessons/draft-form'

// One question with its 2 to 4 choices, the correct one, and an explanation for each choice (E11-REQ-30, 31).
export function QuestionFields({
  question,
  n,
  stale,
  onChange,
  bad,
  disabled,
}: {
  question: EditQuestion
  n: number
  stale: boolean
  onChange: (question: EditQuestion) => void
  bad: (path: string) => boolean
  disabled: boolean
}) {
  const t = useTranslations('draft')
  const name = (field: string) => t('questionField', { n, field })
  const setChoice = (i: number, patch: Partial<EditQuestion['choices'][number]>) =>
    onChange({ ...question, choices: question.choices.map((c, j) => (j === i ? { ...c, ...patch } : c)) })
  const removeChoice = (i: number) =>
    onChange({
      ...question,
      choices: question.choices.filter((_, j) => j !== i),
      correctIndex:
        question.correctIndex === i ? 0 : question.correctIndex > i ? question.correctIndex - 1 : question.correctIndex,
    })
  return (
    <div className="flex flex-col gap-3">
      <Field
        label={name(t('prompt'))}
        value={question.prompt}
        max={500}
        multiline
        invalid={bad('prompt')}
        disabled={disabled}
        onChange={(v) => onChange({ ...question, prompt: v })}
      />
      {stale && <p className="text-sm font-bold">{t('checkExplanations')}</p>}
      {question.choices.map((choice, i) => {
        const label = `${t('choice')} ${i + 1}`
        return (
          <fieldset key={choice.id} className="flex flex-col gap-2 rounded-lg bg-tile p-3">
            <legend className="sr-only">{name(label)}</legend>
            <Field
              label={name(label)}
              value={choice.text}
              max={300}
              invalid={bad(`choices.${i}.text`)}
              disabled={disabled}
              onChange={(v) => setChoice(i, { text: v })}
            />
            <Field
              label={name(`${label}: ${t('explanation')}`)}
              value={choice.explanation}
              max={600}
              multiline
              invalid={bad(`choices.${i}.explanation`)}
              disabled={disabled}
              onChange={(v) => setChoice(i, { explanation: v })}
            />
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex min-h-11 items-center gap-2 text-sm font-bold">
                <input
                  type="radio"
                  name={`correct-${question.id}`}
                  checked={question.correctIndex === i}
                  disabled={disabled}
                  onChange={() => onChange({ ...question, correctIndex: i })}
                  className="size-5 accent-primary"
                />
                <span>
                  <span className="sr-only">{name(label)}: </span>
                  {t('isCorrect')}
                </span>
              </label>
              {question.choices.length > MIN_CHOICES && !disabled && (
                <MiniButton label={t('removeItem', { name: name(label) })} danger onClick={() => removeChoice(i)}>
                  {t('remove')}
                </MiniButton>
              )}
            </div>
          </fieldset>
        )
      })}
      {!disabled &&
        (question.choices.length < MAX_CHOICES ? (
          <MiniButton
            label={t('addChoice', { n })}
            onClick={() =>
              onChange({
                ...question,
                choices: [...question.choices, { id: crypto.randomUUID(), text: '', explanation: '' }],
              })
            }
          >
            {t('add')}
          </MiniButton>
        ) : (
          <p className="text-sm text-muted">{t('limitChoices', { max: MAX_CHOICES })}</p>
        ))}
    </div>
  )
}
