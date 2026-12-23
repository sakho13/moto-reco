import { z } from 'zod'
import { requiredError } from './requiredError'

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
  /** 保険の満了の何日前の最小値（日） */
  INSURANCE_DAYS_BEFORE_MIN: 7,
  /** 保険の満了の何日前の最大値（日） */
  INSURANCE_DAYS_BEFORE_MAX: 90,
} as const

const inAppSchema = z.boolean({
  error: requiredError(
    'アプリ内で知らせるかは必須です',
    'アプリ内で知らせるかは真偽値で指定してください'
  ),
})

const emailSchema = z.boolean({
  error: requiredError(
    'メールで知らせるかは必須です',
    'メールで知らせるかは真偽値で指定してください'
  ),
})

/**
 * メンテナンス通知の設定のバリデーションスキーマ
 */
export const MaintenanceReminderSettingSchema = z.object(
  {
    inApp: inAppSchema,
    email: emailSchema,
    mileageBefore: z
      .number({
        error: requiredError(
          '何km前に知らせるかは必須です',
          '何km前は数値で入力してください'
        ),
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
        error: requiredError(
          '何日前に知らせるかは必須です',
          '何日前は数値で入力してください'
        ),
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
    error: requiredError(
      'メンテナンス通知の設定は必須です',
      'メンテナンス通知の設定の形式が正しくありません'
    ),
  }
)

/**
 * 保険の満了通知の設定のバリデーションスキーマ
 */
export const InsuranceReminderSettingSchema = z.object(
  {
    inApp: inAppSchema,
    email: emailSchema,
    daysBefore: z
      .number({
        error: requiredError(
          '何日前に知らせるかは必須です',
          '何日前は数値で入力してください'
        ),
      })
      .int('何日前は整数で入力してください')
      .min(
        NOTIFICATION_SETTING_RANGE.INSURANCE_DAYS_BEFORE_MIN,
        `何日前は${NOTIFICATION_SETTING_RANGE.INSURANCE_DAYS_BEFORE_MIN}日以上にしてください`
      )
      .max(
        NOTIFICATION_SETTING_RANGE.INSURANCE_DAYS_BEFORE_MAX,
        `何日前は${NOTIFICATION_SETTING_RANGE.INSURANCE_DAYS_BEFORE_MAX}日以下にしてください`
      ),
  },
  {
    error: requiredError(
      '保険の満了通知の設定は必須です',
      '保険の満了通知の設定の形式が正しくありません'
    ),
  }
)

/**
 * 通知設定の更新リクエストのバリデーションスキーマ
 *
 * @remarks
 * 通知の種類ごとに設定画面のフォームが分かれているため、種類ごとに省略できる。
 * 省略した種類は保存済みの値（なければ既定値）のまま変えない。1つ以上は必須。
 */
export const NotificationSettingUpdateRequestSchema = z
  .object({
    maintenanceReminder: MaintenanceReminderSettingSchema.optional(),
    insuranceReminder: InsuranceReminderSettingSchema.optional(),
  })
  .refine(
    (value) =>
      value.maintenanceReminder !== undefined ||
      value.insuranceReminder !== undefined,
    { message: '更新する通知設定を指定してください' }
  )

export type NotificationSettingUpdateRequest = z.infer<
  typeof NotificationSettingUpdateRequestSchema
>

/**
 * ログインせずに止められるお知らせメールの種類
 *
 * @remarks
 * - maintenance: メンテナンス通知
 * - insurance: 保険の満了通知
 */
export const REMINDER_EMAIL_KINDS = ['maintenance', 'insurance'] as const

export type ReminderEmailKind = (typeof REMINDER_EMAIL_KINDS)[number]

/**
 * お知らせメールを止めるリクエストのクエリのバリデーションスキーマ
 *
 * @remarks
 * - token: お知らせメールのURLに埋め込まれたトークン
 * - kind: 止めるメールの種類。省略時はメンテナンス通知（種類を付ける前に送ったメールのため）
 * - 認証は不要（トークンのみで完結する公開エンドポイント）
 */
export const NotificationUnsubscribeQuerySchema = z.object({
  token: z
    .string({ error: requiredError('トークンは必須です') })
    .min(1, 'トークンは必須です')
    .max(512, 'トークンが正しくありません'),
  kind: z
    .enum(REMINDER_EMAIL_KINDS, {
      error: 'メールの種類が正しくありません',
    })
    .default('maintenance'),
})

export type NotificationUnsubscribeQuery = z.infer<
  typeof NotificationUnsubscribeQuerySchema
>
