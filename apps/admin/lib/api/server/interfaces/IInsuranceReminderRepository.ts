import type {
  InsuranceReminderSentKey,
  InsuranceStatusTarget,
} from '@repo/shared-domain'
import type {
  InsuranceReminderNotificationMetadata,
  InsuranceReminderSetting,
  MyUserBikeId,
  UserId,
} from '@repo/shared-types'

/**
 * 保険の満了通知バッチの対象ユーザー
 */
export type InsuranceReminderTargetUser = {
  userId: UserId
  name: string
  notificationEmail: string | null
  /** 保険の満了通知の設定（保存していないユーザーは既定値） */
  setting: InsuranceReminderSetting
}

/**
 * 対象ユーザーが所有中で、保険を登録しているバイク
 */
export type InsuranceReminderTargetBike = {
  userId: UserId
  myUserBikeId: MyUserBikeId
  nickname: string | null
  manufacturerName: string | null
  modelName: string | null
  /** このバイクの保険（すべての契約） */
  insurances: InsuranceStatusTarget[]
  sentKeys: InsuranceReminderSentKey[]
}

/**
 * 送った記録として入れる行
 */
export type InsuranceReminderRecordInput = InsuranceReminderSentKey & {
  myUserBikeId: MyUserBikeId
}

/**
 * 実際に入った送った記録の行
 */
export type RecordedInsuranceReminder = InsuranceReminderRecordInput & {
  id: string
}

/**
 * アプリ内通知（BIKE_INSURANCE_REMINDER）の作成内容
 */
export type InsuranceReminderNotificationInput = {
  userId: UserId
  title: string
  body: string
  metadata: InsuranceReminderNotificationMetadata
}

/**
 * トランザクション内で使う書き込み操作
 */
export interface IInsuranceReminderWriter {
  /**
   * 送った記録を入れ、実際に入った行だけを返す（既にある行は飛ばす）
   */
  insertReminders(
    records: readonly InsuranceReminderRecordInput[]
  ): Promise<RecordedInsuranceReminder[]>

  /**
   * アプリ内通知を作成し、そのIDを返す
   */
  createNotification(input: InsuranceReminderNotificationInput): Promise<string>

  /**
   * 送った記録に作成したアプリ内通知のIDを埋める
   */
  linkNotification(
    reminderIds: readonly string[],
    notificationId: string
  ): Promise<void>
}

export interface IInsuranceReminderRepository {
  /**
   * 通知の対象ユーザーを ID 順に取得する
   *
   * @remarks
   * 有効（ACTIVE）なゲスト以外のユーザーのうち、保険を登録した所有中のバイクがあり、届け先があるユーザーが対象。
   * 届け先があるとは、アプリ内がオン、またはメールがオンで通知用メールアドレスがあること。
   * `afterUserId` を渡すとその ID より後のユーザーを返す。
   */
  findTargetUsers(
    afterUserId: UserId | null,
    limit: number
  ): Promise<InsuranceReminderTargetUser[]>

  /**
   * ユーザーたちの、保険を登録した所有中のバイクを、判定に要る値とあわせて取得する
   */
  findOwnedBikes(
    userIds: readonly UserId[]
  ): Promise<InsuranceReminderTargetBike[]>

  /**
   * 1つのトランザクションで書き込む
   */
  transaction<T>(
    fn: (writer: IInsuranceReminderWriter) => Promise<T>
  ): Promise<T>

  /**
   * 送った記録にメールの送信日時を埋める
   */
  markEmailSent(reminderIds: readonly string[], sentAt: Date): Promise<void>
}
