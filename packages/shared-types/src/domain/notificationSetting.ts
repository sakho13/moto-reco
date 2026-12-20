/**
 * メンテナンス通知の設定
 */
export type MaintenanceReminderSetting = {
  inApp: boolean // アプリ内で知らせる
  email: boolean // メールで知らせる（確認済みの通知用メールアドレスがある場合のみ届く）
  mileageBefore: number // 点検の何km前に知らせるか
  daysBefore: number // 点検の何日前に知らせるか
}

/**
 * 保険の満了通知の設定
 */
export type InsuranceReminderSetting = {
  inApp: boolean // アプリ内で知らせる
  email: boolean // メールで知らせる（確認済みの通知用メールアドレスがある場合のみ届く）
  daysBefore: number // 満了日の何日前に知らせるか
}

/**
 * ユーザーの通知設定
 */
export type NotificationSetting = {
  maintenanceReminder: MaintenanceReminderSetting
  insuranceReminder: InsuranceReminderSetting
}

/**
 * 通知設定の既定値。設定を保存していないユーザーはこの値を使う
 */
export const DEFAULT_NOTIFICATION_SETTING: NotificationSetting = {
  maintenanceReminder: {
    inApp: true,
    email: true,
    mileageBefore: 500,
    daysBefore: 14,
  },
  insuranceReminder: {
    inApp: true,
    email: true,
    daysBefore: 30,
  },
}

/**
 * 通知設定の取得・更新APIのレスポンス
 */
export type ApiResponseNotificationSetting = {
  notificationSetting: NotificationSetting
}
