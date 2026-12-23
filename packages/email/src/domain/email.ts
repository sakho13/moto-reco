export const EmailType = {
  WELCOME: 'WELCOME',
  NOTIFICATION_EMAIL_VERIFICATION: 'NOTIFICATION_EMAIL_VERIFICATION',
  USER_QUIT: 'USER_QUIT',
  MAINTENANCE_REMINDER: 'MAINTENANCE_REMINDER',
  INSURANCE_REMINDER: 'INSURANCE_REMINDER',
} as const

export type EmailType = (typeof EmailType)[keyof typeof EmailType]

export type WelcomeEmailPayload = {
  to: string
  userName: string
}

export type NotificationEmailVerificationEmailPayload = {
  /** 所有確認を行う（確認待ちの）メールアドレス */
  to: string
  /** 確認用の平文トークン（メール本文のURLにのみ埋め込む） */
  token: string
}

export type UserQuitEmailPayload = {
  to: string
  userName: string
  /** 復帰用の平文トークン（メール本文のURLにのみ埋め込む） */
  recoveryToken: string
}

/**
 * メンテナンス通知メールの項目1件分
 */
export type MaintenanceReminderEmailItem = {
  typeName: string
  /** UPCOMING: 点検の何km前・何日前に達した / OVERDUE: 点検時期を過ぎた */
  stage: 'UPCOMING' | 'OVERDUE'
  /** 残りや期日を表す文（例: 「あと 320km（12,500km）」）。書式は送る側で整える */
  detail: string
}

/**
 * メンテナンス通知メールのバイク1台分
 */
export type MaintenanceReminderEmailBike = {
  myUserBikeId: string
  bikeName: string
  /** 判定に使った総走行距離（km）。走行距離の目安を使う項目がなければ null で、注記を出さない */
  currentMileage: number | null
  items: MaintenanceReminderEmailItem[]
}

export type MaintenanceReminderEmailPayload = {
  to: string
  userName: string
  bikes: MaintenanceReminderEmailBike[]
  /** ログインせずにメールを止めるためのトークン（`UnsubscribeTokenService` で発行する） */
  unsubscribeToken: string
}

/**
 * 保険の満了通知メールの保険1件分
 */
export type InsuranceReminderEmailItem = {
  /** 保険の種類の名前（例: 「自賠責保険」） */
  typeName: string
  /** UPCOMING: 満了日が近づいた / EXPIRED: 満了日を過ぎた */
  stage: 'UPCOMING' | 'EXPIRED'
  /** 満了日と残りを表す文（例: 「2027年1月15日 満了（あと20日）」）。書式は送る側で整える */
  detail: string
}

/**
 * 保険の満了通知メールのバイク1台分
 */
export type InsuranceReminderEmailBike = {
  myUserBikeId: string
  bikeName: string
  items: InsuranceReminderEmailItem[]
}

export type InsuranceReminderEmailPayload = {
  to: string
  userName: string
  bikes: InsuranceReminderEmailBike[]
  /** ログインせずにメールを止めるためのトークン（`UnsubscribeTokenService` で種類 insurance として発行する） */
  unsubscribeToken: string
}

export type EmailPayloadByType = {
  [EmailType.WELCOME]: WelcomeEmailPayload
  [EmailType.NOTIFICATION_EMAIL_VERIFICATION]: NotificationEmailVerificationEmailPayload
  [EmailType.USER_QUIT]: UserQuitEmailPayload
  [EmailType.MAINTENANCE_REMINDER]: MaintenanceReminderEmailPayload
  [EmailType.INSURANCE_REMINDER]: InsuranceReminderEmailPayload
}

export type EmailMessage = {
  to: string
  subject: string
  html: string
  /** メールに付ける追加のヘッダー */
  headers?: Record<string, string>
}
