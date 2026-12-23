import {
  type MaintenanceReminderSetting,
  NOTIFICATION_SETTING_RANGE,
} from '@repo/shared-types'

/** 例に使う項目と点検間隔 */
const EXAMPLE_ITEM = {
  typeName: 'エンジンオイル',
  mileageInterval: 3_000,
  periodMonths: 6,
} as const

const formatKm = (value: number): string => `${value.toLocaleString('ja-JP')}km`

/** 入力中の文字列を整数に変換する。空欄・範囲外は null */
const parseInRange = (
  value: string,
  min: number,
  max: number
): number | null => {
  if (value.trim() === '') return null
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed >= min && parsed <= max
    ? parsed
    : null
}

/**
 * 入力中の「何km前」で、いつ知らせるかの例を返す
 *
 * @returns 例の文。入力が空欄か範囲外なら null
 */
export function formatMileageBeforeExample(
  mileageBefore: string
): string | null {
  const before = parseInRange(
    mileageBefore,
    NOTIFICATION_SETTING_RANGE.MILEAGE_BEFORE_MIN,
    NOTIFICATION_SETTING_RANGE.MILEAGE_BEFORE_MAX
  )
  if (before === null) return null

  const { typeName, mileageInterval } = EXAMPLE_ITEM
  const item = `${formatKm(mileageInterval)}ごとの${typeName}`
  return before < mileageInterval
    ? `例: ${item}なら、前回から${formatKm(mileageInterval - before)}で知らせます。`
    : `例: ${item}には長すぎるため、前回から${formatKm(mileageInterval)}で知らせます。`
}

/**
 * 入力中の「何日前」で、いつ知らせるかの例を返す
 *
 * @returns 例の文。入力が空欄か範囲外なら null
 */
export function formatDaysBeforeExample(daysBefore: string): string | null {
  const before = parseInRange(
    daysBefore,
    NOTIFICATION_SETTING_RANGE.DAYS_BEFORE_MIN,
    NOTIFICATION_SETTING_RANGE.DAYS_BEFORE_MAX
  )
  if (before === null) return null

  const { typeName, periodMonths } = EXAMPLE_ITEM
  return `例: ${periodMonths}ヶ月ごとの${typeName}なら、前回から${periodMonths}ヶ月後の${before}日前に知らせます。`
}

/** 保険の例に使う満了日（うるう年でない年の4月30日） */
const INSURANCE_EXAMPLE_END_DATE = Date.UTC(2027, 3, 30)

const MS_PER_DAY = 24 * 60 * 60 * 1000

/**
 * 入力中の保険の「満了日の何日前」で、いつ知らせるかの例を返す
 *
 * @returns 例の文。入力が空欄か範囲外なら null
 */
export function formatInsuranceDaysBeforeExample(
  daysBefore: string
): string | null {
  const before = parseInRange(
    daysBefore,
    NOTIFICATION_SETTING_RANGE.INSURANCE_DAYS_BEFORE_MIN,
    NOTIFICATION_SETTING_RANGE.INSURANCE_DAYS_BEFORE_MAX
  )
  if (before === null) return null

  const notifyOn = new Date(INSURANCE_EXAMPLE_END_DATE - before * MS_PER_DAY)
  return `例: 満了日が4月30日なら、${notifyOn.getUTCMonth() + 1}月${notifyOn.getUTCDate()}日に知らせます。`
}

/**
 * 保存済みの通知設定で、いつ知らせるかを1文で返す
 */
export function formatReminderTiming(
  setting: MaintenanceReminderSetting
): string {
  if (!setting.inApp && !setting.email) {
    return '点検時期の通知はオフです。'
  }
  return `点検時期の${formatKm(setting.mileageBefore)}前か${setting.daysBefore}日前に知らせます（全項目共通）。`
}
