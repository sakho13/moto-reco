import type { MyUserBikeId } from './bike'

/**
 * 保険の種別
 *
 * - COMPULSORY: 自賠責保険
 * - VOLUNTARY: 任意保険
 */
export const INSURANCE_TYPES = ['COMPULSORY', 'VOLUNTARY'] as const

export type InsuranceType = (typeof INSURANCE_TYPES)[number]

/**
 * 保険の種別の表示名（並び順は `INSURANCE_TYPES` に従う）
 */
export const INSURANCE_TYPE_NAMES: Readonly<Record<InsuranceType, string>> = {
  COMPULSORY: '自賠責保険',
  VOLUNTARY: '任意保険',
}

/**
 * 保険の期限の状態
 *
 * - NOT_STARTED: 開始日より前
 * - ACTIVE: 有効
 * - EXPIRING_SOON: 満了が近い（満了まで `INSURANCE_EXPIRING_SOON_DAYS` 日以内）
 * - EXPIRED: 満了日を過ぎた
 * - RENEWED: 同じ種別で、この契約の満了日の翌日までに始まり、より後に満了する契約がある
 */
export const INSURANCE_STATUSES = [
  'NOT_STARTED',
  'ACTIVE',
  'EXPIRING_SOON',
  'EXPIRED',
  'RENEWED',
] as const

export type InsuranceStatus = (typeof INSURANCE_STATUSES)[number]

/**
 * 画面で「満了が近い」と出す日数（満了日までの残り日数がこれ以下）
 *
 * @remarks
 * 通知を出す日数はユーザーの通知設定（`insuranceReminderDaysBefore`）で決まり、これとは別。
 */
export const INSURANCE_EXPIRING_SOON_DAYS = 30

export type InsuranceId = string & { readonly __brand: unique symbol }
export const createInsuranceId = (id: string): InsuranceId => id as InsuranceId

/**
 * 保険の契約（日付は JST の暦日を `YYYY-MM-DD` で表す）
 */
export type Insurance = {
  insuranceId: InsuranceId
  myUserBikeId: MyUserBikeId
  type: InsuranceType
  /** 保険期間の開始日（YYYY-MM-DD） */
  startDate: string
  /** 保険期間の満了日（YYYY-MM-DD）。この日までを有効とみなす */
  endDate: string
  insurerName: string | null
  policyNumber: string | null
  premium: number | null
  /** 補償内容（任意保険のみ） */
  coverageNote: string | null
  memo: string | null
  createdAt: Date
  updatedAt: Date
}

// API型定義

export type ApiResponseInsuranceItem = {
  insuranceId: string
  type: InsuranceType
  typeName: string
  startDate: string
  endDate: string
  insurerName: string | null
  policyNumber: string | null
  premium: number | null
  coverageNote: string | null
  memo: string | null
  status: InsuranceStatus
  /** 満了日を過ぎたか */
  isExpired: boolean
  /** 満了日までの残り日数（JST の暦日。満了日当日は 0、過ぎたら負） */
  daysUntilExpiry: number
  createdAt: string
  updatedAt: string
}

export type ApiResponseInsuranceList = {
  insurances: ApiResponseInsuranceItem[]
}

export type ApiResponseInsuranceDetail = {
  insurance: ApiResponseInsuranceItem
}

/**
 * 保険の満了通知の段階
 *
 * - UPCOMING: 満了日の何日前（通知設定）に達した
 * - EXPIRED: 満了日を過ぎた（更新の契約が登録されていない）
 */
export const INSURANCE_REMINDER_STAGES = ['UPCOMING', 'EXPIRED'] as const

export type InsuranceReminderStage = (typeof INSURANCE_REMINDER_STAGES)[number]

/**
 * 保険の満了通知（NotificationType: BIKE_INSURANCE_REMINDER）の metadata
 */
export type InsuranceReminderNotificationMetadata = {
  myUserBikeId: MyUserBikeId
  items: {
    insuranceId: InsuranceId
    type: InsuranceType
    stage: InsuranceReminderStage
    /** 満了日（YYYY-MM-DD） */
    endDate: string
  }[]
}
