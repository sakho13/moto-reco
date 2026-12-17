'use client'

import Link from 'next/link'
import { useState } from 'react'
import { ApiV1Error } from '@repo/shared-domain'
import {
  DEFAULT_NOTIFICATION_SETTING,
  NOTIFICATION_SETTING_RANGE,
  NotificationSettingUpdateRequestSchema,
  type MaintenanceReminderSetting,
} from '@repo/shared-types'
import { Button } from '@repo/ui/button'
import { ErrorMessage } from '@repo/ui/errorMessage'
import { toast } from '@repo/ui/sonner'
import styles from './MaintenanceReminderSettingForm.module.css'
import { NotificationSwitch } from './NotificationSwitch'
import { IntervalDial } from '@/components/maintenance-setting/IntervalDial'
import { updateNotificationSetting } from '@/lib/hooks/useNotificationSetting'

type MaintenanceReminderSettingFormProps = {
  setting: MaintenanceReminderSetting
  /** 確認済みの通知用メールアドレスがあるか */
  hasNotificationEmail: boolean
}

type FieldErrors = {
  mileageBefore?: string
  daysBefore?: string
}

const DAYS_BEFORE_STEP = 1
const MILEAGE_BEFORE_PRESETS = [300, 500, 1_000]
const DAYS_BEFORE_PRESETS = [7, 14, 30]
const EMAIL_MISSING_ID = 'maintenanceReminderEmailMissing'

/** 入力欄の文字列を数値に変換する。空欄は未入力の undefined */
const parseNumber = (value: string): number | undefined =>
  value.trim() === '' ? undefined : Number(value)

const formatKm = (value: number): string => `${value.toLocaleString('ja-JP')}km`

const formatDays = (value: number): string => `${value}日`

/**
 * メンテナンスの通知の設定フォーム
 *
 * @remarks
 * 範囲チェックは `NotificationSettingUpdateRequestSchema` で行い、
 * エラーは各入力欄の下に出す。保存できたらトーストで知らせる。
 */
export function MaintenanceReminderSettingForm({
  setting,
  hasNotificationEmail,
}: MaintenanceReminderSettingFormProps) {
  const [inApp, setInApp] = useState(setting.inApp)
  const [email, setEmail] = useState(setting.email)
  const [mileageBefore, setMileageBefore] = useState(
    String(setting.mileageBefore)
  )
  const [daysBefore, setDaysBefore] = useState(String(setting.daysBefore))
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const showsEmailMissing = email && !hasNotificationEmail

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')

    const parsed = NotificationSettingUpdateRequestSchema.safeParse({
      maintenanceReminder: {
        inApp,
        email,
        mileageBefore: parseNumber(mileageBefore),
        daysBefore: parseNumber(daysBefore),
      },
    })
    if (!parsed.success) {
      const errors: FieldErrors = {}
      for (const issue of parsed.error.issues) {
        if (issue.path[1] === 'mileageBefore') {
          errors.mileageBefore ??= issue.message
        } else if (issue.path[1] === 'daysBefore') {
          errors.daysBefore ??= issue.message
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
      await updateNotificationSetting(parsed.data)
      toast.success('通知設定を保存しました')
    } catch (err) {
      setError(err instanceof ApiV1Error ? err.message : 'エラーが発生しました')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className={styles.form}>
      <fieldset className={styles.group}>
        <legend className={styles.groupLabel}>知らせ方</legend>
        <NotificationSwitch
          label="アプリ内で知らせる"
          checked={inApp}
          onChange={setInApp}
          disabled={isSubmitting}
        />
        <NotificationSwitch
          label="メールで知らせる"
          checked={email}
          onChange={setEmail}
          disabled={isSubmitting}
          describedBy={showsEmailMissing ? EMAIL_MISSING_ID : undefined}
        />
        {showsEmailMissing && (
          <p id={EMAIL_MISSING_ID} className={styles.warning}>
            通知用メールアドレスが設定されていないため、メールは届きません
            <Link href="/app/profile" className={styles.link}>
              プロフィールで設定する
            </Link>
          </p>
        )}
        {!inApp && !email && (
          <p className={styles.note}>
            アプリ内もメールもオフのため、メンテナンスの通知は届きません
          </p>
        )}
      </fieldset>

      <fieldset className={styles.group}>
        <legend className={styles.groupLabel}>知らせるタイミング</legend>
        <div className={styles.dials}>
          <IntervalDial
            id="maintenanceReminderMileageBefore"
            label="何km前に知らせるか"
            unit="km"
            value={mileageBefore}
            onChange={setMileageBefore}
            step={NOTIFICATION_SETTING_RANGE.MILEAGE_BEFORE_STEP}
            min={NOTIFICATION_SETTING_RANGE.MILEAGE_BEFORE_MIN}
            max={NOTIFICATION_SETTING_RANGE.MILEAGE_BEFORE_MAX}
            startValue={
              DEFAULT_NOTIFICATION_SETTING.maintenanceReminder.mileageBefore
            }
            stepLabel={formatKm(NOTIFICATION_SETTING_RANGE.MILEAGE_BEFORE_STEP)}
            presets={MILEAGE_BEFORE_PRESETS}
            formatPreset={formatKm}
            presetsLabel="何km前の候補"
            error={fieldErrors.mileageBefore}
            disabled={isSubmitting}
            width="wide"
          />
          <IntervalDial
            id="maintenanceReminderDaysBefore"
            label="何日前に知らせるか"
            unit="日"
            value={daysBefore}
            onChange={setDaysBefore}
            step={DAYS_BEFORE_STEP}
            min={NOTIFICATION_SETTING_RANGE.DAYS_BEFORE_MIN}
            max={NOTIFICATION_SETTING_RANGE.DAYS_BEFORE_MAX}
            startValue={
              DEFAULT_NOTIFICATION_SETTING.maintenanceReminder.daysBefore
            }
            stepLabel={formatDays(DAYS_BEFORE_STEP)}
            presets={DAYS_BEFORE_PRESETS}
            formatPreset={formatDays}
            presetsLabel="何日前の候補"
            error={fieldErrors.daysBefore}
            disabled={isSubmitting}
            width="narrow"
          />
        </div>
        <p className={styles.note}>
          次の点検までの残りが、この距離か日数以内になった項目を知らせます。
        </p>
      </fieldset>

      <p className={styles.note}>
        項目ごとの通知のオン・オフは、マイバイクの「点検間隔の設定」で変えられます。
      </p>

      {error && <ErrorMessage>{error}</ErrorMessage>}

      <Button type="submit" fullWidth loading={isSubmitting}>
        保存
      </Button>
    </form>
  )
}
