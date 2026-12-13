export const EmailType = {
  WELCOME: 'WELCOME',
  NOTIFICATION_EMAIL_VERIFICATION: 'NOTIFICATION_EMAIL_VERIFICATION',
  USER_QUIT: 'USER_QUIT',
  MAINTENANCE_REMINDER: 'MAINTENANCE_REMINDER',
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
  /** 判定に使った総走行距離（km） */
  currentMileage: number
  items: MaintenanceReminderEmailItem[]
}

export type MaintenanceReminderEmailPayload = {
  to: string
  userName: string
  bikes: MaintenanceReminderEmailBike[]
}

export type EmailPayloadByType = {
  [EmailType.WELCOME]: WelcomeEmailPayload
  [EmailType.NOTIFICATION_EMAIL_VERIFICATION]: NotificationEmailVerificationEmailPayload
  [EmailType.USER_QUIT]: UserQuitEmailPayload
  [EmailType.MAINTENANCE_REMINDER]: MaintenanceReminderEmailPayload
}

export type EmailMessage = {
  to: string
  subject: string
  html: string
}
