import { EmailType, type EmailPayloadByType } from '@repo/email'
import {
  MaintenanceItemResolutionService,
  MaintenanceReminderEvaluationService,
  MaintenanceReminderMessageFormatter,
  type MaintenanceReminderSentKey,
} from '@repo/shared-domain'
import {
  MAINTENANCE_ITEMS_MASTER,
  type MaintenanceReminderItem,
  type MaintenanceReminderNotificationMetadata,
  type MyUserBikeId,
  type UserId,
} from '@repo/shared-types'
import { getBikeDisplayName, getCurrentDate } from '@repo/shared-utils'
import type {
  IMaintenanceReminderRepository,
  MaintenanceReminderRecordInput,
  MaintenanceReminderTargetBike,
  MaintenanceReminderTargetUser,
} from '../interfaces/IMaintenanceReminderRepository'

/**
 * バッチの動かし方
 *
 * - notify: 送った記録を入れ、アプリ内通知を作り、メールを送る
 * - baseline: 送った記録だけを入れる（通知もメールも出さない）
 * - dryRun: 何も書き込まず、送るはずの内容を返す
 */
export const MAINTENANCE_REMINDER_BATCH_MODES = [
  'notify',
  'baseline',
  'dryRun',
] as const

export type MaintenanceReminderBatchMode =
  (typeof MAINTENANCE_REMINDER_BATCH_MODES)[number]

/**
 * dryRun で返す、送るはずのアプリ内通知とメールの宛先（バイク1台分）
 */
export type MaintenanceReminderPreview = {
  userId: UserId
  myUserBikeId: MyUserBikeId
  bikeName: string
  title: string
  body: string
  /** メールの宛先（null: メールを送らない） */
  emailTo: string | null
}

/**
 * バッチの結果（dryRun の件数は書き込んだ場合の見込み）
 */
export type MaintenanceReminderBatchResult = {
  mode: MaintenanceReminderBatchMode
  processedUserCount: number
  processedBikeCount: number
  recordedKeyCount: number
  createdNotificationCount: number
  sentEmailCount: number
  failedUserIds: UserId[]
  emailFailedUserIds: UserId[]
  previews?: MaintenanceReminderPreview[]
}

type MaintenanceReminderEmailType = typeof EmailType.MAINTENANCE_REMINDER

/**
 * メンテナンス通知メールの送信に使う操作（`EmailService` が満たす）
 */
export type MaintenanceReminderEmailSender = {
  sendByType(
    type: MaintenanceReminderEmailType,
    payload: EmailPayloadByType[MaintenanceReminderEmailType]
  ): Promise<void>
}

/**
 * メールを止めるためのトークンの発行（`UnsubscribeTokenService` が満たす）
 */
export type UnsubscribeTokenIssuer = {
  issue(userId: UserId): string
}

type BikeEvaluation = {
  bike: MaintenanceReminderTargetBike
  bikeName: string
  reminders: MaintenanceReminderItem[]
  keysToRecord: MaintenanceReminderSentKey[]
}

type NotifiedBike = {
  evaluation: BikeEvaluation
  items: MaintenanceReminderItem[]
  reminderIds: string[]
}

type UserOutcome = {
  bikeCount: number
  recordedKeyCount: number
  createdNotificationCount: number
  emailSent: boolean
  emailFailed: boolean
  previews: MaintenanceReminderPreview[]
}

const USER_PAGE_SIZE = 100

const toKey = (myUserBikeId: string, key: MaintenanceReminderSentKey) =>
  `${myUserBikeId}:${key.type}:${key.maintenanceId}:${key.stage}`

/** メールの宛先（null: メールを送らない） */
const toEmailTo = (user: MaintenanceReminderTargetUser): string | null =>
  user.setting.email ? user.notificationEmail : null

/**
 * メンテナンス通知（点検時期が近い・過ぎた項目のお知らせ）を送るバッチのサービス
 *
 * @remarks
 * 知らせるのは、送った記録が実際に入った項目だけ。メールはコミット後に送る。
 */
export class MaintenanceReminderBatchService {
  constructor(
    private readonly _repository: IMaintenanceReminderRepository,
    private readonly _emailSender: MaintenanceReminderEmailSender,
    private readonly _unsubscribeTokenIssuer: UnsubscribeTokenIssuer,
    private readonly _evaluationService: MaintenanceReminderEvaluationService = new MaintenanceReminderEvaluationService(),
    private readonly _formatter: MaintenanceReminderMessageFormatter = new MaintenanceReminderMessageFormatter(),
    private readonly _resolutionService: MaintenanceItemResolutionService = new MaintenanceItemResolutionService()
  ) {}

  async run(params: {
    now: Date
    mode: MaintenanceReminderBatchMode
  }): Promise<MaintenanceReminderBatchResult> {
    const { now, mode } = params
    const result: MaintenanceReminderBatchResult = {
      mode,
      processedUserCount: 0,
      processedBikeCount: 0,
      recordedKeyCount: 0,
      createdNotificationCount: 0,
      sentEmailCount: 0,
      failedUserIds: [],
      emailFailedUserIds: [],
      ...(mode === 'dryRun' ? { previews: [] } : {}),
    }

    let afterUserId: UserId | null = null
    for (;;) {
      const users: MaintenanceReminderTargetUser[] =
        await this._repository.findTargetUsers(afterUserId, USER_PAGE_SIZE)
      if (users.length === 0) break

      const deliverableUsers = users.filter(
        (user) => user.setting.inApp || toEmailTo(user) !== null
      )
      const bikesByUserId = await this.findBikesByUserId(deliverableUsers)

      for (const user of deliverableUsers) {
        const bikes = bikesByUserId?.get(user.userId)
        if (!bikes) {
          result.failedUserIds.push(user.userId)
          continue
        }

        try {
          const outcome = await this.processUser(user, bikes, now, mode)
          result.processedUserCount += 1
          result.processedBikeCount += outcome.bikeCount
          result.recordedKeyCount += outcome.recordedKeyCount
          result.createdNotificationCount += outcome.createdNotificationCount
          if (outcome.emailSent) result.sentEmailCount += 1
          if (outcome.emailFailed) result.emailFailedUserIds.push(user.userId)
          result.previews?.push(...outcome.previews)
        } catch (error) {
          console.error(
            `[MaintenanceReminderBatchService] ユーザー ${user.userId} の処理に失敗しました`,
            error
          )
          result.failedUserIds.push(user.userId)
        }
      }

      const lastUser = users.at(-1)
      if (!lastUser || users.length < USER_PAGE_SIZE) break
      afterUserId = lastUser.userId
    }

    return result
  }

  /**
   * ユーザーごとの所有中のバイクを返す（取得に失敗したときは null）
   */
  private async findBikesByUserId(
    users: readonly MaintenanceReminderTargetUser[]
  ): Promise<Map<UserId, MaintenanceReminderTargetBike[]> | null> {
    try {
      const bikes = await this._repository.findOwnedBikes(
        users.map((user) => user.userId)
      )
      const bikesByUserId = new Map<UserId, MaintenanceReminderTargetBike[]>(
        users.map((user) => [user.userId, []])
      )
      for (const bike of bikes) {
        bikesByUserId.get(bike.userId)?.push(bike)
      }
      return bikesByUserId
    } catch (error) {
      console.error(
        '[MaintenanceReminderBatchService] 所有中のバイクの取得に失敗しました',
        error
      )
      return null
    }
  }

  private async processUser(
    user: MaintenanceReminderTargetUser,
    bikes: readonly MaintenanceReminderTargetBike[],
    now: Date,
    mode: MaintenanceReminderBatchMode
  ): Promise<UserOutcome> {
    const evaluations = bikes.map((bike) => this.evaluateBike(user, bike, now))
    const emailTo = toEmailTo(user)

    if (mode === 'dryRun') {
      return this.previewUser(user, evaluations, emailTo)
    }

    const outcome: UserOutcome = {
      bikeCount: bikes.length,
      recordedKeyCount: 0,
      createdNotificationCount: 0,
      emailSent: false,
      emailFailed: false,
      previews: [],
    }

    const records: MaintenanceReminderRecordInput[] = evaluations.flatMap(
      (evaluation) =>
        evaluation.keysToRecord.map((key) => ({
          ...key,
          myUserBikeId: evaluation.bike.myUserBikeId,
        }))
    )
    if (records.length === 0) return outcome

    const notifiedBikes = await this._repository.transaction(async (writer) => {
      const inserted = await writer.insertReminders(records)
      outcome.recordedKeyCount = inserted.length
      if (mode !== 'notify') return []

      const notified: NotifiedBike[] = []
      for (const evaluation of evaluations) {
        const { myUserBikeId } = evaluation.bike
        const insertedRows = inserted.filter(
          (row) => row.myUserBikeId === myUserBikeId
        )
        const insertedKeys = new Set(
          insertedRows.map((row) => toKey(myUserBikeId, row))
        )
        const items = evaluation.reminders.filter((item) =>
          insertedKeys.has(toKey(myUserBikeId, item))
        )
        if (items.length === 0) continue

        const reminderIds = insertedRows.map((row) => row.id)
        if (user.setting.inApp) {
          const notificationId = await writer.createNotification({
            userId: user.userId,
            title: this._formatter.title(evaluation.bikeName, items),
            body: this._formatter.body(items, evaluation.bike.currentMileage),
            metadata: this.buildMetadata(myUserBikeId, items),
          })
          await writer.linkNotification(reminderIds, notificationId)
          outcome.createdNotificationCount += 1
        }
        notified.push({ evaluation, items, reminderIds })
      }
      return notified
    })

    if (emailTo && notifiedBikes.length > 0) {
      const emailResult = await this.sendEmail(user, emailTo, notifiedBikes)
      outcome.emailSent = emailResult
      outcome.emailFailed = !emailResult
    }

    return outcome
  }

  private evaluateBike(
    user: MaintenanceReminderTargetUser,
    bike: MaintenanceReminderTargetBike,
    now: Date
  ): BikeEvaluation {
    const items = this._resolutionService.resolve(
      MAINTENANCE_ITEMS_MASTER,
      bike.maintenanceSettings
    )
    const { reminders, keysToRecord } = this._evaluationService.evaluate({
      now,
      currentMileage: bike.currentMileage,
      items,
      maintenanceLogs: bike.maintenanceLogs,
      mileageBefore: user.setting.mileageBefore,
      daysBefore: user.setting.daysBefore,
      sentKeys: bike.sentKeys,
    })
    return {
      bike,
      bikeName: getBikeDisplayName(bike),
      reminders,
      keysToRecord,
    }
  }

  private previewUser(
    user: MaintenanceReminderTargetUser,
    evaluations: readonly BikeEvaluation[],
    emailTo: string | null
  ): UserOutcome {
    const notifiable = evaluations.filter(
      (evaluation) => evaluation.reminders.length > 0
    )

    return {
      bikeCount: evaluations.length,
      recordedKeyCount: evaluations.reduce(
        (sum, evaluation) => sum + evaluation.keysToRecord.length,
        0
      ),
      createdNotificationCount: user.setting.inApp ? notifiable.length : 0,
      emailSent: emailTo !== null && notifiable.length > 0,
      emailFailed: false,
      previews: notifiable.map((evaluation) => ({
        userId: user.userId,
        myUserBikeId: evaluation.bike.myUserBikeId,
        bikeName: evaluation.bikeName,
        title: this._formatter.title(evaluation.bikeName, evaluation.reminders),
        body: this._formatter.body(
          evaluation.reminders,
          evaluation.bike.currentMileage
        ),
        emailTo,
      })),
    }
  }

  private buildMetadata(
    myUserBikeId: MyUserBikeId,
    items: readonly MaintenanceReminderItem[]
  ): MaintenanceReminderNotificationMetadata {
    return {
      myUserBikeId,
      items: items.map((item) => ({ type: item.type, stage: item.stage })),
    }
  }

  /**
   * メールを送り、送れたら送った記録に送信日時を埋める（送れたかを返す）
   */
  private async sendEmail(
    user: MaintenanceReminderTargetUser,
    emailTo: string,
    notifiedBikes: readonly NotifiedBike[]
  ): Promise<boolean> {
    try {
      await this._emailSender.sendByType(EmailType.MAINTENANCE_REMINDER, {
        to: emailTo,
        userName: user.name,
        unsubscribeToken: this._unsubscribeTokenIssuer.issue(user.userId),
        bikes: notifiedBikes.map(({ evaluation, items }) => ({
          myUserBikeId: evaluation.bike.myUserBikeId,
          bikeName: evaluation.bikeName,
          currentMileage: this._formatter.includesMileage(items)
            ? evaluation.bike.currentMileage
            : null,
          items: items.map((item) => ({
            typeName: item.typeName,
            stage: item.stage,
            detail: this._formatter.detail(item),
          })),
        })),
      })
    } catch (error) {
      console.error(
        `[MaintenanceReminderBatchService] ユーザー ${user.userId} へのメール送信に失敗しました`,
        error
      )
      return false
    }

    try {
      await this._repository.markEmailSent(
        notifiedBikes.flatMap((bike) => bike.reminderIds),
        getCurrentDate()
      )
    } catch (error) {
      console.error(
        `[MaintenanceReminderBatchService] ユーザー ${user.userId} のメール送信日時の記録に失敗しました`,
        error
      )
    }
    return true
  }
}
