import { z } from 'zod'
import { MAINTENANCE_TYPES } from '../domain/maintenance'
import { requiredError } from './requiredError'

/**
 * メンテナンス項目設定で入力できる点検間隔の範囲
 */
export const MAINTENANCE_SETTING_RANGE = {
  /** 走行距離の最小値（km） */
  MILEAGE_MIN: 100,
  /** 走行距離の最大値（km） */
  MILEAGE_MAX: 100_000,
  /** 期間の最小値（月） */
  PERIOD_MIN: 1,
  /** 期間の最大値（月） */
  PERIOD_MAX: 120,
} as const

/**
 * メンテナンス項目設定のパスパラメータ（メンテナンス種別）のバリデーションスキーマ
 */
export const MaintenanceSettingTypeParamSchema = z.enum(MAINTENANCE_TYPES, {
  error: 'メンテナンス項目の指定が正しくありません',
})

/**
 * メンテナンス項目設定の更新リクエストのバリデーションスキーマ
 */
export const MaintenanceSettingUpdateRequestSchema = z.object({
  recommendedMileageInterval: z
    .number({
      error: requiredError(
        '走行距離の点検間隔は必須です（目安なしは null）',
        '走行距離は数値で入力してください'
      ),
    })
    .int('走行距離は整数で入力してください')
    .min(
      MAINTENANCE_SETTING_RANGE.MILEAGE_MIN,
      `走行距離は${MAINTENANCE_SETTING_RANGE.MILEAGE_MIN.toLocaleString('ja-JP')}km以上にしてください`
    )
    .max(
      MAINTENANCE_SETTING_RANGE.MILEAGE_MAX,
      `走行距離は${MAINTENANCE_SETTING_RANGE.MILEAGE_MAX.toLocaleString('ja-JP')}km以下にしてください`
    )
    .nullable(),
  recommendedPeriodMonths: z
    .number({
      error: requiredError(
        '期間の点検間隔は必須です（目安なしは null）',
        '期間は数値で入力してください'
      ),
    })
    .int('期間は整数で入力してください')
    .min(
      MAINTENANCE_SETTING_RANGE.PERIOD_MIN,
      `期間は${MAINTENANCE_SETTING_RANGE.PERIOD_MIN}ヶ月以上にしてください`
    )
    .max(
      MAINTENANCE_SETTING_RANGE.PERIOD_MAX,
      `期間は${MAINTENANCE_SETTING_RANGE.PERIOD_MAX}ヶ月以下にしてください`
    )
    .nullable(),
  isEnabled: z.boolean({
    error: requiredError(
      '通知の有効・無効は必須です',
      '通知の有効・無効は真偽値で指定してください'
    ),
  }),
})

export type MaintenanceSettingUpdateRequest = z.infer<
  typeof MaintenanceSettingUpdateRequestSchema
>
