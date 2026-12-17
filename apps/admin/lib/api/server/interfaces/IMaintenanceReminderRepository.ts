import type {
  MaintenanceReminderLogSummary,
  MaintenanceReminderSentKey,
  MaintenanceSettingEntity,
} from '@repo/shared-domain'
import type {
  MaintenanceReminderNotificationMetadata,
  MaintenanceReminderSetting,
  MyUserBikeId,
  UserId,
} from '@repo/shared-types'

/**
 * メンテナンス通知バッチの対象ユーザー
 */
export type MaintenanceReminderTargetUser = {
  userId: UserId
  name: string
  notificationEmail: string | null
  /** 通知設定（保存していないユーザーは既定値） */
  setting: MaintenanceReminderSetting
}

/**
 * 対象ユーザーが所有中のバイク
 */
export type MaintenanceReminderTargetBike = {
  userId: UserId
  myUserBikeId: MyUserBikeId
  nickname: string | null
  manufacturerName: string | null
  modelName: string | null
  /** 総走行距離（km） */
  currentMileage: number
  maintenanceSettings: MaintenanceSettingEntity[]
  maintenanceLogs: MaintenanceReminderLogSummary[]
  sentKeys: MaintenanceReminderSentKey[]
}

/**
 * 送った記録として入れる行
 */
export type MaintenanceReminderRecordInput = MaintenanceReminderSentKey & {
  myUserBikeId: MyUserBikeId
}

/**
 * 実際に入った送った記録の行
 */
export type RecordedMaintenanceReminder = MaintenanceReminderRecordInput & {
  id: string
}

/**
 * アプリ内通知（BIKE_MAINTENANCE_REMINDER）の作成内容
 */
export type MaintenanceReminderNotificationInput = {
  userId: UserId
  title: string
  body: string
  metadata: MaintenanceReminderNotificationMetadata
}

/**
 * トランザクション内で使う書き込み操作
 */
export interface IMaintenanceReminderWriter {
  /**
   * 送った記録を入れ、実際に入った行だけを返す（既にある行は飛ばす）
   */
  insertReminders(
    records: readonly MaintenanceReminderRecordInput[]
  ): Promise<RecordedMaintenanceReminder[]>

  /**
   * アプリ内通知を作成し、そのIDを返す
   */
  createNotification(
    input: MaintenanceReminderNotificationInput
  ): Promise<string>

  /**
   * 送った記録に作成したアプリ内通知のIDを埋める
   */
  linkNotification(
    reminderIds: readonly string[],
    notificationId: string
  ): Promise<void>
}

export interface IMaintenanceReminderRepository {
  /**
   * 通知の対象ユーザーを ID 順に取得する
   *
   * @remarks
   * 有効（ACTIVE）なゲスト以外のユーザーのうち、所有中のバイクがあり、届け先があるユーザーが対象。
   * 届け先があるとは、アプリ内がオン、またはメールがオンで通知用メールアドレスがあること。
   * `afterUserId` を渡すとその ID より後のユーザーを返す。
   */
  findTargetUsers(
    afterUserId: UserId | null,
    limit: number
  ): Promise<MaintenanceReminderTargetUser[]>

  /**
   * ユーザーたちの所有中のバイクを、判定に要る値とあわせて取得する
   */
  findOwnedBikes(
    userIds: readonly UserId[]
  ): Promise<MaintenanceReminderTargetBike[]>

  /**
   * 1つのトランザクションで書き込む
   */
  transaction<T>(
    fn: (writer: IMaintenanceReminderWriter) => Promise<T>
  ): Promise<T>

  /**
   * 送った記録にメールの送信日時を埋める
   */
  markEmailSent(reminderIds: readonly string[], sentAt: Date): Promise<void>
}
