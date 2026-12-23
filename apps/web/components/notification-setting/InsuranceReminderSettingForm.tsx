'use client'

import Link from 'next/link'
import { useState } from 'react'
import { ApiV1Error } from '@repo/shared-domain'
import {
  DEFAULT_NOTIFICATION_SETTING,
  type InsuranceReminderSetting,
  NOTIFICATION_SETTING_RANGE,
  NotificationSettingUpdateRequestSchema,
} from '@repo/shared-types'
import { Button } from '@repo/ui/button'
import { ErrorMessage } from '@repo/ui/errorMessage'
import { toast } from '@repo/ui/sonner'
import { IntervalDial } from '@/components/maintenance-setting/IntervalDial'
import { updateNotificationSetting } from '@/lib/hooks/useNotificationSetting'
import styles from './MaintenanceReminderSettingForm.module.css'
import { NotificationSwitch } from './NotificationSwitch'
import { formatInsuranceDaysBeforeExample } from './reminderTiming'

type InsuranceReminderSettingFormProps = {
  setting: InsuranceReminderSetting
  /** 確認済みの通知用メールアドレスがあるか */
  hasNotificationEmail: boolean
}

const DAYS_BEFORE_STEP = 1
const DAYS_BEFORE_PRESETS = [14, 30, 60]
const EMAIL_MISSING_ID = 'insuranceReminderEmailMissing'

/** 入力欄の文字列を数値に変換する。空欄は未入力の undefined */
const parseNumber = (value: string): number | undefined =>
  value.trim() === '' ? undefined : Number(value)

const formatDays = (value: number): string => `${value}日`

/**
 * 保険の満了通知の設定フォーム
 *
 * @remarks
 * 保険の満了通知の設定だけを送る（メンテナンス通知の設定は変えない）。
 * 範囲チェックは `NotificationSettingUpdateRequestSchema` で行い、エラーは入力欄の下に出す。
 * アプリ内もメールもオフの間は知らせるタイミングを出さず、保存済みの値のまま送る。
 */
export function InsuranceReminderSettingForm({
  setting,
  hasNotificationEmail,
}: InsuranceReminderSettingFormProps) {
  const [inApp, setInApp] = useState(setting.inApp)
  const [email, setEmail] = useState(setting.email)
  const [daysBefore, setDaysBefore] = useState(String(setting.daysBefore))
  const [daysBeforeError, setDaysBeforeError] = useState<string>()
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const isReminderOff = !inApp && !email
  const showsEmailMissing = email && !hasNotificationEmail
  const daysBeforeExample = formatInsuranceDaysBeforeExample(daysBefore)

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')

    const parsed = NotificationSettingUpdateRequestSchema.safeParse({
      insuranceReminder: {
        inApp,
        email,
        daysBefore: isReminderOff
          ? setting.daysBefore
          : parseNumber(daysBefore),
      },
    })
    if (!parsed.success) {
      let fieldError: string | undefined
      for (const issue of parsed.error.issues) {
        if (issue.path[1] === 'daysBefore') {
          fieldError ??= issue.message
        } else {
          setError(issue.message)
        }
      }
      setDaysBeforeError(fieldError)
      return
    }
    setDaysBeforeError(undefined)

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
    <form
      onSubmit={handleSubmit}
      noValidate
      className={styles.form}
      data-testid="insurance-reminder-setting-form"
    >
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
        {isReminderOff && (
          <p className={styles.note}>
            アプリ内もメールもオフのため、保険の満了の通知は届きません
          </p>
        )}
      </fieldset>

      {!isReminderOff && (
        <fieldset className={styles.group}>
          <legend className={styles.groupLabel}>知らせるタイミング</legend>
          <p className={styles.description}>
            登録した保険の満了日の何日前に知らせるかを決めます。満了日を過ぎても更新の契約が登録されていなければ、もう一度知らせます。
          </p>
          <div className={styles.dials}>
            <IntervalDial
              id="insuranceReminderDaysBefore"
              label="満了日の何日前に知らせるか"
              unit="日"
              value={daysBefore}
              onChange={setDaysBefore}
              step={DAYS_BEFORE_STEP}
              min={NOTIFICATION_SETTING_RANGE.INSURANCE_DAYS_BEFORE_MIN}
              max={NOTIFICATION_SETTING_RANGE.INSURANCE_DAYS_BEFORE_MAX}
              startValue={
                DEFAULT_NOTIFICATION_SETTING.insuranceReminder.daysBefore
              }
              stepLabel={formatDays(DAYS_BEFORE_STEP)}
              presets={DAYS_BEFORE_PRESETS}
              formatPreset={formatDays}
              presetsLabel="満了日の何日前の候補"
              error={daysBeforeError}
              disabled={isSubmitting}
              width="narrow"
            >
              {daysBeforeExample && (
                <p className={styles.note} aria-live="polite">
                  {daysBeforeExample}
                </p>
              )}
            </IntervalDial>
          </div>
        </fieldset>
      )}

      {error && <ErrorMessage>{error}</ErrorMessage>}

      <Button type="submit" fullWidth loading={isSubmitting}>
        保存
      </Button>
    </form>
  )
}
