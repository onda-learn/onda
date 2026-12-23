'use client'

import { useId, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Field, MiniButton } from '@/features/lessons/components/draft-fields'
import { IMAGE_TYPES, MAX_IMAGE_BYTES } from '@/features/lessons/upload-image'
import { StateNotice } from '@/features/shared/components/state-notice'
import type { ErrorCode, Result } from '@/server/result'
import type { Slide } from '@/server/lessons/lesson-content'

// The picture of one slide in the editor (E11-REQ-61, 65): choose a file, write what it shows, or remove it. A refused file
// says why in one line, and the slide stays as it was.
export type ImageNotice = 'type' | 'size' | ErrorCode
export function SlideImageControl({
  slide,
  n,
  url,
  upload,
  onChange,
  bad,
  disabled,
  initialNotice = null,
}: {
  slide: Slide
  n: number
  url?: string
  upload?: (file: File) => Promise<Result<{ fileId: string }>>
  onChange: (slide: Slide) => void
  bad: boolean
  disabled: boolean
  initialNotice?: ImageNotice | null
}) {
  const t = useTranslations('draft')
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [notice, setNotice] = useState<ImageNotice | null>(initialNotice)
  const [busy, setBusy] = useState(false)
  const name = t('slideName', { n })

  async function choose(file: File | undefined) {
    if (!file || !upload) return
    if (!IMAGE_TYPES.includes(file.type)) return setNotice('type')
    if (file.size > MAX_IMAGE_BYTES) return setNotice('size')
    setNotice(null)
    setBusy(true)
    try {
      const made = await upload(file)
      if (made.success)
        onChange({ ...slide, image: { file_id: made.data.fileId, alt: slide.image?.alt ?? '' } } as Slide)
      else setNotice(made.error)
    } catch {
      setNotice('unavailable')
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  const refusal =
    notice === 'type'
      ? t('imageType')
      : notice === 'size'
        ? t('imageSize')
        : notice === 'daily_limit'
          ? t('imageDaily')
          : notice === 'invalid'
            ? t('imageInvalid')
            : notice
              ? t('imageFailed')
              : null
  return (
    <div className="flex flex-col gap-2 rounded-lg bg-tile p-3">
      <p className="text-sm font-bold">{t('imageHeading', { name })}</p>
      {refusal && (
        <StateNotice tone="error" alert>
          {refusal}
        </StateNotice>
      )}
      {bad && !slide.image && <p className="text-sm font-bold text-error-ink">{t('imageNeeded')}</p>}
      {slide.image && (
        <>
          {url && (
            <figure className="overflow-hidden rounded-lg bg-surface">
              {/* A signed storage URL or a local preview: next/image would need the host listed. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt={slide.image.alt} className="max-h-48 w-full object-contain" />
            </figure>
          )}
          <Field
            label={t('slideField', { n, field: t('imageAlt') })}
            value={slide.image.alt}
            max={200}
            multiline
            invalid={bad}
            disabled={disabled}
            onChange={(alt) => onChange({ ...slide, image: { file_id: slide.image!.file_id, alt } } as Slide)}
          />
        </>
      )}
      {!disabled && upload && (
        <div className="flex flex-wrap items-center gap-1">
          <input
            ref={input}
            id={id}
            type="file"
            accept={IMAGE_TYPES.join(',')}
            aria-label={t('imageFile', { name })}
            className="sr-only"
            tabIndex={-1}
            onChange={(e) => void choose(e.target.files?.[0])}
          />
          <MiniButton
            label={t(slide.image ? 'imageChange' : 'imageAdd', { name })}
            disabled={busy}
            onClick={() => input.current?.click()}
          >
            {busy ? t('imageUploading') : t(slide.image ? 'imageChangeShort' : 'imageAddShort')}
          </MiniButton>
          {slide.image && (
            <MiniButton
              label={t('imageRemove', { name })}
              danger
              onClick={() => onChange({ ...slide, image: undefined } as Slide)}
            >
              {t('remove')}
            </MiniButton>
          )}
        </div>
      )}
    </div>
  )
}
