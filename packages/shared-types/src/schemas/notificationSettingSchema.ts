import { z } from 'zod'

/**
 * 通知設定で入力できる値の範囲
 */
export const NOTIFICATION_SETTING_RANGE = {
  /** 何km前の最小値（km） */
  MILEAGE_BEFORE_MIN: 100,
  /** 何km前の最大値（km） */
  MILEAGE_BEFORE_MAX: 5_000,
  /** 何km前の刻み（km） */
  MILEAGE_BEFORE_STEP: 100,
  /** 何日前の最小値（日） */
  DAYS_BEFORE_MIN: 1,
  /** 何日前の最大値（日） */
  DAYS_BEFORE_MAX: 60,
} as const

/**
 * 通知設定の更新リクエストのバリデーションスキーマ
 */
export const NotificationSettingUpdateRequestSchema = z.object({
  maintenanceReminder: z.object(
    {
      inApp: z.boolean({
        required_error: 'アプリ内で知らせるかは必須です',
        invalid_type_error: 'アプリ内で知らせるかは真偽値で指定してください',
      }),
      email: z.boolean({
        required_error: 'メールで知らせるかは必須です',
        invalid_type_error: 'メールで知らせるかは真偽値で指定してください',
      }),
      mileageBefore: z
        .number({
          required_error: '何km前に知らせるかは必須です',
          invalid_type_error: '何km前は数値で入力してください',
        })
        .int('何km前は整数で入力してください')
        .min(
          NOTIFICATION_SETTING_RANGE.MILEAGE_BEFORE_MIN,
          `何km前は${NOTIFICATION_SETTING_RANGE.MILEAGE_BEFORE_MIN.toLocaleString('ja-JP')}km以上にしてください`
        )
        .max(
          NOTIFICATION_SETTING_RANGE.MILEAGE_BEFORE_MAX,
          `何km前は${NOTIFICATION_SETTING_RANGE.MILEAGE_BEFORE_MAX.toLocaleString('ja-JP')}km以下にしてください`
        )
        .multipleOf(
          NOTIFICATION_SETTING_RANGE.MILEAGE_BEFORE_STEP,
          `何km前は${NOTIFICATION_SETTING_RANGE.MILEAGE_BEFORE_STEP}km単位で入力してください`
        ),
      daysBefore: z
        .number({
          required_error: '何日前に知らせるかは必須です',
          invalid_type_error: '何日前は数値で入力してください',
        })
        .int('何日前は整数で入力してください')
        .min(
          NOTIFICATION_SETTING_RANGE.DAYS_BEFORE_MIN,
          `何日前は${NOTIFICATION_SETTING_RANGE.DAYS_BEFORE_MIN}日以上にしてください`
        )
        .max(
          NOTIFICATION_SETTING_RANGE.DAYS_BEFORE_MAX,
          `何日前は${NOTIFICATION_SETTING_RANGE.DAYS_BEFORE_MAX}日以下にしてください`
        ),
    },
    {
      required_error: 'メンテナンス通知の設定は必須です',
      invalid_type_error: 'メンテナンス通知の設定の形式が正しくありません',
    }
  ),
})

export type NotificationSettingUpdateRequest = z.infer<
  typeof NotificationSettingUpdateRequestSchema
>

/**
 * メンテナンス通知メールを止めるリクエストのクエリのバリデーションスキーマ
 *
 * @remarks
 * - token: お知らせメールのURLに埋め込まれたトークン
 * - 認証は不要（トークンのみで完結する公開エンドポイント）
 */
export const NotificationUnsubscribeQuerySchema = z.object({
  token: z
    .string({ required_error: 'トークンは必須です' })
    .min(1, 'トークンは必須です')
    .max(512, 'トークンが正しくありません'),
})

export type NotificationUnsubscribeQuery = z.infer<
  typeof NotificationUnsubscribeQuerySchema
>
