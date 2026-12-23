import {
  type EmailPayloadByType,
  EmailType,
  type UnsubscribeKind,
} from '@repo/email'
import {
  InsuranceReminderEvaluationService,
  type InsuranceReminderItem,
  InsuranceReminderMessageFormatter,
  type InsuranceReminderSentKey,
} from '@repo/shared-domain'
import type {
  InsuranceReminderNotificationMetadata,
  MyUserBikeId,
  UserId,
} from '@repo/shared-types'
import { getBikeDisplayName, getCurrentDate } from '@repo/shared-utils'
import type {
  IInsuranceReminderRepository,
  InsuranceReminderRecordInput,
  InsuranceReminderTargetBike,
  InsuranceReminderTargetUser,
} from '../interfaces/IInsuranceReminderRepository'
import {
  MAINTENANCE_REMINDER_BATCH_MODES,
  type MaintenanceReminderBatchMode,
} from './MaintenanceReminderBatchService'

/**
 * バッチの動かし方（メンテナンス通知のバッチと同じ）
 *
 * - notify: 送った記録を入れ、アプリ内通知を作り、メールを送る
 * - baseline: 送った記録だけを入れる（通知もメールも出さない）
 * - dryRun: 何も書き込まず、送るはずの内容を返す
 */
export const INSURANCE_REMINDER_BATCH_MODES = MAINTENANCE_REMINDER_BATCH_MODES

export type InsuranceReminderBatchMode = MaintenanceReminderBatchMode

/**
 * dryRun で返す、送るはずのアプリ内通知とメールの宛先（バイク1台分）
 */
export type InsuranceReminderPreview = {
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
export type InsuranceReminderBatchResult = {
  mode: InsuranceReminderBatchMode
  processedUserCount: number
  processedBikeCount: number
  recordedKeyCount: number
  createdNotificationCount: number
  sentEmailCount: number
  failedUserIds: UserId[]
  emailFailedUserIds: UserId[]
  previews?: InsuranceReminderPreview[]
}

type InsuranceReminderEmailType = typeof EmailType.INSURANCE_REMINDER

/**
 * 保険の満了通知メールの送信に使う操作（`EmailService` が満たす）
 */
export type InsuranceReminderEmailSender = {
  sendByType(
    type: InsuranceReminderEmailType,
    payload: EmailPayloadByType[InsuranceReminderEmailType]
  ): Promise<void>
}

/**
 * メールを止めるためのトークンの発行（`UnsubscribeTokenService` が満たす）
 */
export type InsuranceUnsubscribeTokenIssuer = {
  issue(userId: UserId, kind: UnsubscribeKind): string
}

type BikeEvaluation = {
  bike: InsuranceReminderTargetBike
  bikeName: string
  reminders: InsuranceReminderItem[]
  keysToRecord: InsuranceReminderSentKey[]
}

type NotifiedBike = {
  evaluation: BikeEvaluation
  items: InsuranceReminderItem[]
  reminderIds: string[]
}

type UserOutcome = {
  bikeCount: number
  recordedKeyCount: number
  createdNotificationCount: number
  emailSent: boolean
  emailFailed: boolean
  previews: InsuranceReminderPreview[]
}

const USER_PAGE_SIZE = 100

const LOG_PREFIX = '[InsuranceReminderBatchService]'

const toKey = (myUserBikeId: string, key: InsuranceReminderSentKey) =>
  `${myUserBikeId}:${key.insuranceId}:${key.stage}`

/** メールの宛先（null: メールを送らない） */
const toEmailTo = (user: InsuranceReminderTargetUser): string | null =>
  user.setting.email ? user.notificationEmail : null

/**
 * 保険の満了通知（満了日が近い・過ぎた保険のお知らせ）を送るバッチのサービス
 *
 * @remarks
 * 知らせるのは、送った記録が実際に入った保険だけ。メールはコミット後に送る。
 * アプリ内通知はバイク1台につき1件、メールはユーザー1人につき1通。
 */
export class InsuranceReminderBatchService {
  constructor(
    private readonly _repository: IInsuranceReminderRepository,
    private readonly _emailSender: InsuranceReminderEmailSender,
    private readonly _unsubscribeTokenIssuer: InsuranceUnsubscribeTokenIssuer,
    private readonly _evaluationService: InsuranceReminderEvaluationService = new InsuranceReminderEvaluationService(),
    private readonly _formatter: InsuranceReminderMessageFormatter = new InsuranceReminderMessageFormatter()
  ) {}

  async run(params: {
    now: Date
    mode: InsuranceReminderBatchMode
  }): Promise<InsuranceReminderBatchResult> {
    const { now, mode } = params
    const result: InsuranceReminderBatchResult = {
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
      const users: InsuranceReminderTargetUser[] =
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
            `${LOG_PREFIX} ユーザー ${user.userId} の処理に失敗しました`,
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
   * ユーザーごとの、保険を登録した所有中のバイクを返す（取得に失敗したときは null）
   */
  private async findBikesByUserId(
    users: readonly InsuranceReminderTargetUser[]
  ): Promise<Map<UserId, InsuranceReminderTargetBike[]> | null> {
    try {
      const bikes = await this._repository.findOwnedBikes(
        users.map((user) => user.userId)
      )
      const bikesByUserId = new Map<UserId, InsuranceReminderTargetBike[]>(
        users.map((user) => [user.userId, []])
      )
      for (const bike of bikes) {
        bikesByUserId.get(bike.userId)?.push(bike)
      }
      return bikesByUserId
    } catch (error) {
      console.error(`${LOG_PREFIX} 所有中のバイクの取得に失敗しました`, error)
      return null
    }
  }

  private async processUser(
    user: InsuranceReminderTargetUser,
    bikes: readonly InsuranceReminderTargetBike[],
    now: Date,
    mode: InsuranceReminderBatchMode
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

    const records: InsuranceReminderRecordInput[] = evaluations.flatMap(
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
            body: this._formatter.body(items),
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
    user: InsuranceReminderTargetUser,
    bike: InsuranceReminderTargetBike,
    now: Date
  ): BikeEvaluation {
    const { reminders, keysToRecord } = this._evaluationService.evaluate({
      now,
      insurances: bike.insurances,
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
    user: InsuranceReminderTargetUser,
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
        body: this._formatter.body(evaluation.reminders),
        emailTo,
      })),
    }
  }

  private buildMetadata(
    myUserBikeId: MyUserBikeId,
    items: readonly InsuranceReminderItem[]
  ): InsuranceReminderNotificationMetadata {
    return {
      myUserBikeId,
      items: items.map((item) => ({
        insuranceId: item.insuranceId,
        type: item.type,
        stage: item.stage,
        endDate: item.endDate,
      })),
    }
  }

  /**
   * メールを送り、送れたら送った記録に送信日時を埋める（送れたかを返す）
   */
  private async sendEmail(
    user: InsuranceReminderTargetUser,
    emailTo: string,
    notifiedBikes: readonly NotifiedBike[]
  ): Promise<boolean> {
    try {
      await this._emailSender.sendByType(EmailType.INSURANCE_REMINDER, {
        to: emailTo,
        userName: user.name,
        unsubscribeToken: this._unsubscribeTokenIssuer.issue(
          user.userId,
          'insurance'
        ),
        bikes: notifiedBikes.map(({ evaluation, items }) => ({
          myUserBikeId: evaluation.bike.myUserBikeId,
          bikeName: evaluation.bikeName,
          items: items.map((item) => ({
            typeName: item.typeName,
            stage: item.stage,
            detail: this._formatter.detail(item),
          })),
        })),
      })
    } catch (error) {
      console.error(
        `${LOG_PREFIX} ユーザー ${user.userId} へのメール送信に失敗しました`,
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
        `${LOG_PREFIX} ユーザー ${user.userId} のメール送信日時の記録に失敗しました`,
        error
      )
    }
    return true
  }
}
