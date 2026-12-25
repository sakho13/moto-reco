'use client'

import { type FormEvent, useState } from 'react'
import {
  ApiV1Error,
  addDaysToDateOnly,
  toJstDateOnly,
} from '@repo/shared-domain'
import {
  PARKING_FAIL_REASONS,
  PARKING_REPORT_COMMENT_MAX,
  type ParkingConditions,
  type ParkingFailReason,
} from '@repo/shared-types'
import { getCurrentDate } from '@repo/shared-utils'
import { Button } from '@repo/ui/button'
import { DateInput } from '@repo/ui/dateInput'
import { ErrorMessage } from '@repo/ui/errorMessage'
import { FormField } from '@repo/ui/formField'
import { toast } from '@repo/ui/sonner'
import { Textarea } from '@repo/ui/textarea'
import { ModalBase } from '@/components/common/ModalBase'
import { trackEvent } from '@/lib/analytics'
import { useParkingBike } from '@/lib/hooks/useParkingBike'
import { createParkingReport } from '@/lib/hooks/useParkingPlaces'
import { ParkingOptionChips } from './ParkingOptionChips'
import styles from './ParkingReportModal.module.css'
import { FIT_ICON_PATHS } from './parkingFitIcon'
import {
  CONDITION_DEFINITIONS,
  CONDITION_KEYS,
  FAIL_REASON_LABELS,
  type ParkingOption,
} from './parkingLabels'

const FAIL_REASON_OPTIONS = PARKING_FAIL_REASONS.map((value) => ({
  value,
  label: FAIL_REASON_LABELS[value],
}))

const RESULT_BUTTONS = [
  { couldPark: true, label: '置けた', icon: FIT_ICON_PATHS.PARKED },
  { couldPark: false, label: '置けなかった', icon: FIT_ICON_PATHS.NOT_FIT },
] as const

type Props = {
  placeId: string
  placeName: string
  onClose: () => void
}

/**
 * 「置けた / 置けなかった」を報告するシート
 *
 * @remarks
 * 現地ですぐ送れるよう、「置けた」を選ぶだけ（置けなかったときは理由も）で送信できる。
 * 条件・コメント・訪問日は「くわしく」に畳んでおく。
 */
export function ParkingReportModal({ placeId, placeName, onClose }: Props) {
  const { bike } = useParkingBike()
  const [today] = useState(() => toJstDateOnly(getCurrentDate()))
  const [couldPark, setCouldPark] = useState<boolean | null>(null)
  const [failReasons, setFailReasons] = useState<ParkingFailReason[]>([])
  const [conditions, setConditions] = useState<Partial<ParkingConditions>>({})
  const [comment, setComment] = useState('')
  const [visitedOn, setVisitedOn] = useState(today)
  const [isDetailOpen, setIsDetailOpen] = useState(false)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const canSubmit =
    couldPark === true || (couldPark === false && failReasons.length > 0)

  const selectResult = (value: boolean) => {
    setCouldPark(value)
    setFailReasons([])
  }

  const toggleFailReason = (value: ParkingFailReason) =>
    setFailReasons((prev) =>
      prev.includes(value)
        ? prev.filter((reason) => reason !== value)
        : [...prev, value]
    )

  const toggleCondition = (
    key: keyof ParkingConditions,
    value: string | boolean
  ) =>
    setConditions((prev) => ({
      ...prev,
      [key]: prev[key] === value ? null : value,
    }))

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (couldPark === null || !canSubmit) return
    setError('')
    setIsSubmitting(true)
    try {
      await createParkingReport(placeId, {
        ...conditions,
        myUserBikeId: bike?.myUserBikeId ?? null,
        couldPark,
        failReasons,
        comment,
        visitedOn,
      })
      trackEvent('parking_report_create', {
        could_park: couldPark,
        has_bike: bike !== null,
        has_comment: comment.trim() !== '',
      })
      toast.success('報告しました。ありがとうございます')
      onClose()
    } catch (err) {
      trackEvent('parking_error', {
        operation: 'report',
        ...(err instanceof ApiV1Error ? { error_code: err.errorCode } : {}),
      })
      setError(err instanceof ApiV1Error ? err.message : '報告に失敗しました')
    } finally {
      setIsSubmitting(false)
    }
  }

  const hint =
    couldPark === null
      ? '置けたかどうかを選んでください'
      : canSubmit
        ? 'ほかの人には、訪問した年月と排気量の区分だけが表示されます'
        : '理由を1つ以上選んでください'

  return (
    <ModalBase title="この場所の報告" onClose={onClose} layout="sheet">
      <form onSubmit={handleSubmit} className={styles.form}>
        <p className={styles.target}>
          <span className={styles.placeName}>{placeName}</span>
          <span className={styles.bike}>
            {bike
              ? `${bike.name}（${bike.displacement}cc）で訪問`
              : '愛車の排気量なしで報告します'}
          </span>
        </p>

        <div className={styles.results}>
          {RESULT_BUTTONS.map((button) => (
            <button
              key={button.label}
              type="button"
              className={`${styles.result} ${button.couldPark ? styles.ok : styles.ng}`}
              aria-pressed={couldPark === button.couldPark}
              onClick={() => selectResult(button.couldPark)}
              disabled={isSubmitting}
            >
              <svg
                viewBox="4 3 26 26"
                className={styles.resultIcon}
                aria-hidden="true"
              >
                <path d={button.icon} />
              </svg>
              {button.label}
            </button>
          ))}
        </div>

        {couldPark === false && (
          <ParkingOptionChips
            label="理由（1つ以上選択）"
            options={FAIL_REASON_OPTIONS}
            selected={failReasons}
            onToggle={toggleFailReason}
            disabled={isSubmitting}
          />
        )}

        <button
          type="button"
          className={styles.detailToggle}
          aria-expanded={isDetailOpen}
          onClick={() => setIsDetailOpen((prev) => !prev)}
        >
          <span>くわしく（任意）</span>
          <span>{isDetailOpen ? '閉じる' : '開く'}</span>
        </button>

        {isDetailOpen && (
          <div className={styles.details}>
            {CONDITION_KEYS.map((key) => {
              const definition = CONDITION_DEFINITIONS[key]
              const options: ParkingOption<string | boolean>[] =
                definition.options
              const value = conditions[key]
              return (
                <ParkingOptionChips
                  key={key}
                  label={definition.label}
                  options={options}
                  selected={value == null ? [] : [value]}
                  onToggle={(next) => toggleCondition(key, next)}
                  disabled={isSubmitting}
                />
              )
            })}
            <FormField
              label="コメント"
              htmlFor="parkingReportComment"
              helperText={`最大${PARKING_REPORT_COMMENT_MAX}文字。個人がわかる内容は書かないでください`}
            >
              <Textarea
                id="parkingReportComment"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                maxLength={PARKING_REPORT_COMMENT_MAX}
                rows={2}
                disabled={isSubmitting}
              />
            </FormField>
            <FormField label="訪問日" htmlFor="parkingReportVisitedOn" required>
              <DateInput
                id="parkingReportVisitedOn"
                value={visitedOn}
                onChange={(e) => setVisitedOn(e.target.value)}
                min={addDaysToDateOnly(today, -365)}
                max={today}
                required
                disabled={isSubmitting}
              />
            </FormField>
          </div>
        )}

        {error && <ErrorMessage>{error}</ErrorMessage>}

        <Button
          type="submit"
          size="lg"
          fullWidth
          disabled={!canSubmit}
          loading={isSubmitting}
        >
          送信する
        </Button>
        <p className={styles.hint}>{hint}</p>
      </form>
    </ModalBase>
  )
}
