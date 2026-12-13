'use client'

import { useState } from 'react'
import {
  ApiV1Error,
  type MaintenanceScheduleLogSummary,
} from '@repo/shared-domain'
import {
  MAINTENANCE_SETTING_RANGE,
  MaintenanceSettingUpdateRequestSchema,
  type MaintenanceItem,
} from '@repo/shared-types'
import { Button } from '@repo/ui/button'
import { ErrorMessage } from '@repo/ui/errorMessage'
import { toast } from '@repo/ui/sonner'
import { IntervalDial } from './IntervalDial'
import styles from './MaintenanceSettingEditSheet.module.css'
import {
  buildMileageDraft,
  buildPeriodDraft,
  formatDefaultInterval,
  formatDueMonth,
} from './maintenanceSettingForecast'
import { MileageRuler } from './MileageRuler'
import { ModalBase } from '@/components/common/ModalBase'
import {
  resetMaintenanceSetting,
  updateMaintenanceSetting,
} from '@/lib/hooks/useMaintenanceItems'

type MaintenanceSettingEditSheetProps = {
  bikeId: string
  item: MaintenanceItem
  /** 整備記録。取得前は null */
  scheduleLogs: MaintenanceScheduleLogSummary[] | null
  /** 車両の総走行距離（km）。取得前は null */
  currentMileage: number | null
  onClose: () => void
}

type FieldErrors = {
  mileage?: string
  period?: string
}

const MILEAGE_STEP = 500
const PERIOD_STEP = 1

/** 既定の間隔がない項目で、空欄から − / ＋ を押したときに入れる値 */
const MILEAGE_START = 3_000
const PERIOD_START = 12

/** 入力欄の文字列を数値に変換する。空欄は「目安なし」を表す null */
const parseInterval = (value: string): number | null =>
  value.trim() === '' ? null : Number(value)

/** 範囲内の整数のときだけ値を返す。ものさしと時期の表示に使う */
const toValidInterval = (
  value: string,
  min: number,
  max: number
): number | null => {
  const parsed = parseInterval(value)
  return parsed !== null &&
    Number.isInteger(parsed) &&
    parsed >= min &&
    parsed <= max
    ? parsed
    : null
}

const formatKm = (value: number): string => `${value.toLocaleString('ja-JP')}km`

const formatMonths = (value: number): string => `${value}ヶ月`

/**
 * 既定の値・その1.5倍・2倍を候補にする。既定がなければ候補なし
 *
 * @remarks
 * 1.5倍は `step` の倍数に丸め、範囲を超える候補は除く。
 */
const buildPresets = (
  defaultValue: number | null,
  step: number,
  max: number
): number[] => {
  if (defaultValue === null) return []
  const candidates = [
    defaultValue,
    Math.round((defaultValue * 1.5) / step) * step,
    defaultValue * 2,
  ]
  return [...new Set(candidates)].filter((value) => value <= max)
}

/**
 * メンテナンス項目の点検間隔・通知を編集するシート
 *
 * @remarks
 * 入力欄が空のときは「その目安なし」として null を保存する。
 * 範囲チェックは `MaintenanceSettingUpdateRequestSchema` で行い、
 * エラーは各入力欄の下に出す。「既定に戻す」は設定済みの項目にだけ表示する。
 * 前回の整備記録があれば、入力中の間隔で次の点検の距離（ものさし）と時期を出す。
 */
export function MaintenanceSettingEditSheet({
  bikeId,
  item,
  scheduleLogs,
  currentMileage,
  onClose,
}: MaintenanceSettingEditSheetProps) {
  const [mileage, setMileage] = useState(
    item.recommendedMileageInterval?.toString() ?? ''
  )
  const [period, setPeriod] = useState(
    item.recommendedPeriodMonths?.toString() ?? ''
  )
  const [isEnabled, setIsEnabled] = useState(item.isEnabled)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [now] = useState(() => new Date())

  const hasSource = scheduleLogs !== null && currentMileage !== null
  const hasRecord =
    scheduleLogs?.some((log) => log.types.includes(item.type)) ?? false

  const draftMileage = toValidInterval(
    mileage,
    MAINTENANCE_SETTING_RANGE.MILEAGE_MIN,
    MAINTENANCE_SETTING_RANGE.MILEAGE_MAX
  )
  const draftPeriod = toValidInterval(
    period,
    MAINTENANCE_SETTING_RANGE.PERIOD_MIN,
    MAINTENANCE_SETTING_RANGE.PERIOD_MAX
  )
  const mileageDraft =
    hasSource && draftMileage !== null
      ? buildMileageDraft(item, draftMileage, scheduleLogs, currentMileage, now)
      : null
  const periodDraft =
    hasSource && draftPeriod !== null
      ? buildPeriodDraft(item, draftPeriod, scheduleLogs, currentMileage, now)
      : null

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')

    const parsed = MaintenanceSettingUpdateRequestSchema.safeParse({
      recommendedMileageInterval: parseInterval(mileage),
      recommendedPeriodMonths: parseInterval(period),
      isEnabled,
    })
    if (!parsed.success) {
      const errors: FieldErrors = {}
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === 'recommendedMileageInterval') {
          errors.mileage ??= issue.message
        } else if (issue.path[0] === 'recommendedPeriodMonths') {
          errors.period ??= issue.message
        } else {
          setError(issue.message)
        }
      }
      setFieldErrors(errors)
      return
    }
    setFieldErrors({})

    setIsSubmitting(true)
    try {
      await updateMaintenanceSetting(bikeId, item.type, parsed.data)
      toast.success(`${item.typeName}の点検間隔を保存しました`)
      onClose()
    } catch (err) {
      setError(err instanceof ApiV1Error ? err.message : 'エラーが発生しました')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleReset = async () => {
    setError('')
    setIsSubmitting(true)
    try {
      await resetMaintenanceSetting(bikeId, item.type)
      toast.success(`${item.typeName}を既定に戻しました`)
      onClose()
    } catch (err) {
      setError(err instanceof ApiV1Error ? err.message : 'エラーが発生しました')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <ModalBase
      title={`${item.typeName}の点検間隔`}
      onClose={onClose}
      layout="sheet"
    >
      <form onSubmit={handleSubmit} noValidate className={styles.form}>
        <p className={styles.defaultText}>
          {formatDefaultInterval(
            item.defaultRecommendedMileageInterval,
            item.defaultRecommendedPeriodMonths
          )}
        </p>

        <IntervalDial
          id="maintenanceSettingMileage"
          label="走行距離の間隔（km）"
          unit="km"
          value={mileage}
          onChange={setMileage}
          step={MILEAGE_STEP}
          min={MAINTENANCE_SETTING_RANGE.MILEAGE_MIN}
          max={MAINTENANCE_SETTING_RANGE.MILEAGE_MAX}
          startValue={item.defaultRecommendedMileageInterval ?? MILEAGE_START}
          stepLabel={formatKm(MILEAGE_STEP)}
          presets={buildPresets(
            item.defaultRecommendedMileageInterval,
            MILEAGE_STEP,
            MAINTENANCE_SETTING_RANGE.MILEAGE_MAX
          )}
          formatPreset={formatKm}
          presetsLabel="走行距離の候補"
          clearLabel="走行距離の目安なし"
          error={fieldErrors.mileage}
          disabled={isSubmitting}
          width="wide"
        >
          {mileageDraft && (
            <MileageRuler
              draft={mileageDraft}
              defaultMileageInterval={item.defaultRecommendedMileageInterval}
            />
          )}
          {hasSource && !hasRecord && (
            <p className={styles.note}>
              整備を記録すると、前回からの距離がものさしで出ます
            </p>
          )}
        </IntervalDial>

        <IntervalDial
          id="maintenanceSettingPeriod"
          label="期間の間隔（ヶ月）"
          unit="ヶ月"
          value={period}
          onChange={setPeriod}
          step={PERIOD_STEP}
          min={MAINTENANCE_SETTING_RANGE.PERIOD_MIN}
          max={MAINTENANCE_SETTING_RANGE.PERIOD_MAX}
          startValue={item.defaultRecommendedPeriodMonths ?? PERIOD_START}
          stepLabel={formatMonths(PERIOD_STEP)}
          presets={buildPresets(
            item.defaultRecommendedPeriodMonths,
            PERIOD_STEP,
            MAINTENANCE_SETTING_RANGE.PERIOD_MAX
          )}
          formatPreset={formatMonths}
          presetsLabel="期間の候補"
          clearLabel="期間の目安なし"
          error={fieldErrors.period}
          disabled={isSubmitting}
          width="narrow"
          aside={
            periodDraft && (
              <span aria-live="polite">
                次は {formatDueMonth(periodDraft.dueDate)}
              </span>
            )
          }
        />

        <div className={styles.lampRow}>
          <label className={styles.lamp}>
            <input
              type="checkbox"
              role="switch"
              className={styles.lampInput}
              checked={isEnabled}
              onChange={(event) => setIsEnabled(event.target.checked)}
              disabled={isSubmitting}
            />
            <span className={styles.lampBulb} aria-hidden="true" />
            この項目を通知する
          </label>
          <span className={styles.lampNote}>
            {isEnabled
              ? '点検予定と通知に出す'
              : '点検予定にも通知にも出さない'}
          </span>
        </div>

        {error && <ErrorMessage>{error}</ErrorMessage>}

        <div
          className={`${styles.actions} ${item.isCustomized ? '' : styles.actionsSingle}`}
        >
          <Button type="submit" fullWidth loading={isSubmitting}>
            保存
          </Button>
          {item.isCustomized && (
            <Button
              type="button"
              variant="cloud"
              onClick={handleReset}
              disabled={isSubmitting}
            >
              既定に戻す
            </Button>
          )}
        </div>
      </form>
    </ModalBase>
  )
}
