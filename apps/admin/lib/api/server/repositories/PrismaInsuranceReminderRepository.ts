import type { Prisma, PrismaClient } from '@repo/database'
import {
  createInsuranceId,
  createMyUserBikeId,
  createUserId,
  DEFAULT_NOTIFICATION_SETTING,
  type UserId,
} from '@repo/shared-types'
import type {
  IInsuranceReminderRepository,
  IInsuranceReminderWriter,
  InsuranceReminderNotificationInput,
  InsuranceReminderRecordInput,
  InsuranceReminderTargetBike,
  InsuranceReminderTargetUser,
  RecordedInsuranceReminder,
} from '../interfaces/IInsuranceReminderRepository'
import { PrismaRepositoryBase } from './PrismaRepositoryBase'

const { insuranceReminder: DEFAULT_REMINDER_SETTING } =
  DEFAULT_NOTIFICATION_SETTING

const HAS_NOTIFICATION_EMAIL: Prisma.MUserWhereInput = {
  notificationEmail: { not: null },
}

/** 届け先があるユーザー: アプリ内がオン、またはメールがオンで通知用メールアドレスがある（設定の行がなければ既定値） */
const DELIVERABLE_CONDITIONS: Prisma.MUserWhereInput[] = [
  { notificationSetting: { is: { insuranceReminderInApp: true } } },
  {
    ...HAS_NOTIFICATION_EMAIL,
    notificationSetting: { is: { insuranceReminderEmail: true } },
  },
  ...(DEFAULT_REMINDER_SETTING.inApp
    ? [{ notificationSetting: { is: null } }]
    : DEFAULT_REMINDER_SETTING.email
      ? [{ ...HAS_NOTIFICATION_EMAIL, notificationSetting: { is: null } }]
      : []),
]

/** 保険を登録した所有中のバイク */
const OWNED_BIKE_WITH_INSURANCE: Prisma.TUserMyBikeWhereInput = {
  ownStatus: 'OWN',
  insurances: { some: {} },
}

/** `@db.Date` の値を `YYYY-MM-DD` に変換する */
const toDateOnly = (date: Date): string => date.toISOString().slice(0, 10)

/**
 * 保険の満了通知バッチのPrisma実装
 */
export class PrismaInsuranceReminderRepository
  extends PrismaRepositoryBase
  implements IInsuranceReminderRepository
{
  constructor(private readonly _client: PrismaClient) {
    super(_client)
  }

  async findTargetUsers(
    afterUserId: UserId | null,
    limit: number
  ): Promise<InsuranceReminderTargetUser[]> {
    const users = await this.connection.mUser.findMany({
      where: {
        ...(afterUserId ? { id: { gt: afterUserId } } : {}),
        status: 'ACTIVE',
        role: { not: 'GUEST' },
        myBikes: { some: OWNED_BIKE_WITH_INSURANCE },
        OR: DELIVERABLE_CONDITIONS,
      },
      orderBy: { id: 'asc' },
      take: limit,
      select: {
        id: true,
        name: true,
        notificationEmail: true,
        notificationSetting: {
          select: {
            insuranceReminderInApp: true,
            insuranceReminderEmail: true,
            insuranceReminderDaysBefore: true,
          },
        },
      },
    })

    return users.map((user) => ({
      userId: createUserId(user.id),
      name: user.name,
      notificationEmail: user.notificationEmail,
      setting: user.notificationSetting
        ? {
            inApp: user.notificationSetting.insuranceReminderInApp,
            email: user.notificationSetting.insuranceReminderEmail,
            daysBefore: user.notificationSetting.insuranceReminderDaysBefore,
          }
        : { ...DEFAULT_REMINDER_SETTING },
    }))
  }

  async findOwnedBikes(
    userIds: readonly UserId[]
  ): Promise<InsuranceReminderTargetBike[]> {
    if (userIds.length === 0) return []

    const myBikes = await this.connection.tUserMyBike.findMany({
      where: { userId: { in: [...userIds] }, ...OWNED_BIKE_WITH_INSURANCE },
      orderBy: [{ userId: 'asc' }, { ownedAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        userId: true,
        nickname: true,
        userBike: {
          select: {
            bike: {
              select: {
                modelName: true,
                manufacturer: { select: { name: true } },
              },
            },
          },
        },
        insurances: {
          orderBy: [{ type: 'asc' }, { endDate: 'asc' }],
          select: { id: true, type: true, startDate: true, endDate: true },
        },
        insuranceReminders: {
          select: { insuranceId: true, stage: true },
        },
      },
    })

    return myBikes.map((myBike) => ({
      userId: createUserId(myBike.userId),
      myUserBikeId: createMyUserBikeId(myBike.id),
      nickname: myBike.nickname,
      manufacturerName: myBike.userBike.bike?.manufacturer.name ?? null,
      modelName: myBike.userBike.bike?.modelName ?? null,
      insurances: myBike.insurances.map((insurance) => ({
        insuranceId: createInsuranceId(insurance.id),
        type: insurance.type,
        startDate: toDateOnly(insurance.startDate),
        endDate: toDateOnly(insurance.endDate),
      })),
      sentKeys: myBike.insuranceReminders.map((reminder) => ({
        insuranceId: createInsuranceId(reminder.insuranceId),
        stage: reminder.stage,
      })),
    }))
  }

  async transaction<T>(
    fn: (writer: IInsuranceReminderWriter) => Promise<T>
  ): Promise<T> {
    return this._client.$transaction((tx) =>
      fn(new PrismaInsuranceReminderWriter(tx))
    )
  }

  async markEmailSent(
    reminderIds: readonly string[],
    sentAt: Date
  ): Promise<void> {
    if (reminderIds.length === 0) return
    await this.connection.tUserMyBikeInsuranceReminder.updateMany({
      where: { id: { in: [...reminderIds] } },
      data: { emailSentAt: sentAt },
    })
  }
}

class PrismaInsuranceReminderWriter
  extends PrismaRepositoryBase
  implements IInsuranceReminderWriter
{
  async insertReminders(
    records: readonly InsuranceReminderRecordInput[]
  ): Promise<RecordedInsuranceReminder[]> {
    if (records.length === 0) return []

    const rows =
      await this.connection.tUserMyBikeInsuranceReminder.createManyAndReturn({
        data: records.map((record) => ({
          userMyBikeId: record.myUserBikeId,
          insuranceId: record.insuranceId,
          stage: record.stage,
        })),
        skipDuplicates: true,
        select: {
          id: true,
          userMyBikeId: true,
          insuranceId: true,
          stage: true,
        },
      })

    return rows.map((row) => ({
      id: row.id,
      myUserBikeId: createMyUserBikeId(row.userMyBikeId),
      insuranceId: createInsuranceId(row.insuranceId),
      stage: row.stage,
    }))
  }

  async createNotification(
    input: InsuranceReminderNotificationInput
  ): Promise<string> {
    const notification = await this.connection.tNotification.create({
      data: {
        userId: input.userId,
        type: 'BIKE_INSURANCE_REMINDER',
        title: input.title,
        body: input.body,
        metadata: input.metadata,
      },
      select: { id: true },
    })
    return notification.id
  }

  async linkNotification(
    reminderIds: readonly string[],
    notificationId: string
  ): Promise<void> {
    if (reminderIds.length === 0) return
    await this.connection.tUserMyBikeInsuranceReminder.updateMany({
      where: { id: { in: [...reminderIds] } },
      data: { notificationId },
    })
  }
}
