'use client'

import { useState } from 'react'
import { ApiV1Error } from '@repo/shared-domain'
import {
  MaintenanceSettingUpdateRequestSchema,
  type MaintenanceItem,
} from '@repo/shared-types'
import { Button } from '@repo/ui/button'
import { Checkbox } from '@repo/ui/checkbox'
import { ErrorMessage } from '@repo/ui/errorMessage'
import { FormField } from '@repo/ui/formField'
import { Input } from '@repo/ui/input'
import { toast } from '@repo/ui/sonner'
import { formatMaintenanceInterval } from './formatMaintenanceInterval'
import styles from './MaintenanceSettingEditModal.module.css'
import { ModalBase } from '@/components/common/ModalBase'
import {
  resetMaintenanceSetting,
  updateMaintenanceSetting,
} from '@/lib/hooks/useMaintenanceItems'

type MaintenanceSettingEditModalProps = {
  bikeId: string
  item: MaintenanceItem
  onClose: () => void
}

type FieldErrors = {
  mileage?: string
  period?: string
}

/** 入力欄の文字列を数値に変換する。空欄は「目安なし」を表す null */
const parseInterval = (value: string): number | null =>
  value.trim() === '' ? null : Number(value)

/**
 * メンテナンス項目の点検間隔・通知を編集するモーダル
 *
 * @remarks
 * 入力欄が空のときは「その目安なし」として null を保存する。
 * 範囲チェックは `MaintenanceSettingUpdateRequestSchema` で行い、
 * エラーは各入力欄の下に出す。「既定に戻す」は設定済みの項目にだけ表示する。
 */
export function MaintenanceSettingEditModal({
  bikeId,
  item,
  onClose,
}: MaintenanceSettingEditModalProps) {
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
    <ModalBase title={`${item.typeName}の点検間隔`} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        <p className={styles.defaultText}>
          既定:{' '}
          {formatMaintenanceInterval(
            item.defaultRecommendedMileageInterval,
            item.defaultRecommendedPeriodMonths
          )}
        </p>

        <FormField
          label="走行距離の間隔（km）"
          htmlFor="maintenanceSettingMileage"
          error={fieldErrors.mileage}
          helperText="空欄にすると走行距離の目安なしになります"
        >
          <Input
            id="maintenanceSettingMileage"
            type="number"
            inputMode="numeric"
            value={mileage}
            onChange={(e) => setMileage(e.target.value)}
            error={!!fieldErrors.mileage}
            disabled={isSubmitting}
          />
        </FormField>

        <FormField
          label="期間の間隔（ヶ月）"
          htmlFor="maintenanceSettingPeriod"
          error={fieldErrors.period}
          helperText="空欄にすると期間の目安なしになります"
        >
          <Input
            id="maintenanceSettingPeriod"
            type="number"
            inputMode="numeric"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            error={!!fieldErrors.period}
            disabled={isSubmitting}
          />
        </FormField>

        <Checkbox
          checked={isEnabled}
          onChange={(e) => setIsEnabled(e.target.checked)}
          label="この項目を通知する"
          disabled={isSubmitting}
        />

        {error && <ErrorMessage>{error}</ErrorMessage>}

        <div className={styles.actions}>
          <Button type="submit" fullWidth loading={isSubmitting}>
            保存
          </Button>
          {item.isCustomized && (
            <Button
              type="button"
              variant="cloud"
              fullWidth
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
