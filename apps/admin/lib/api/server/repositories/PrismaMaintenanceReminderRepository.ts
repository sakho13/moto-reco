import type { Prisma, PrismaClient } from '@repo/database'
import { MaintenanceSettingEntity } from '@repo/shared-domain'
import {
  createMyUserBikeId,
  createUserId,
  DEFAULT_NOTIFICATION_SETTING,
  type UserId,
} from '@repo/shared-types'
import type {
  IMaintenanceReminderRepository,
  IMaintenanceReminderWriter,
  MaintenanceReminderNotificationInput,
  MaintenanceReminderRecordInput,
  MaintenanceReminderTargetBike,
  MaintenanceReminderTargetUser,
  RecordedMaintenanceReminder,
} from '../interfaces/IMaintenanceReminderRepository'
import { PrismaRepositoryBase } from './PrismaRepositoryBase'

const { maintenanceReminder: DEFAULT_REMINDER_SETTING } =
  DEFAULT_NOTIFICATION_SETTING

const HAS_NOTIFICATION_EMAIL: Prisma.MUserWhereInput = {
  notificationEmail: { not: null },
}

/** 届け先があるユーザー: アプリ内がオン、またはメールがオンで通知用メールアドレスがある（設定の行がなければ既定値） */
const DELIVERABLE_CONDITIONS: Prisma.MUserWhereInput[] = [
  { notificationSetting: { is: { maintenanceReminderInApp: true } } },
  {
    ...HAS_NOTIFICATION_EMAIL,
    notificationSetting: { is: { maintenanceReminderEmail: true } },
  },
  ...(DEFAULT_REMINDER_SETTING.inApp
    ? [{ notificationSetting: { is: null } }]
    : DEFAULT_REMINDER_SETTING.email
      ? [{ ...HAS_NOTIFICATION_EMAIL, notificationSetting: { is: null } }]
      : []),
]

/**
 * メンテナンス通知バッチのPrisma実装
 */
export class PrismaMaintenanceReminderRepository
  extends PrismaRepositoryBase
  implements IMaintenanceReminderRepository
{
  constructor(private readonly _client: PrismaClient) {
    super(_client)
  }

  async findTargetUsers(
    afterUserId: UserId | null,
    limit: number
  ): Promise<MaintenanceReminderTargetUser[]> {
    const users = await this.connection.mUser.findMany({
      where: {
        ...(afterUserId ? { id: { gt: afterUserId } } : {}),
        status: 'ACTIVE',
        role: { not: 'GUEST' },
        myBikes: { some: { ownStatus: 'OWN' } },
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
            maintenanceReminderInApp: true,
            maintenanceReminderEmail: true,
            maintenanceReminderMileageBefore: true,
            maintenanceReminderDaysBefore: true,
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
            inApp: user.notificationSetting.maintenanceReminderInApp,
            email: user.notificationSetting.maintenanceReminderEmail,
            mileageBefore:
              user.notificationSetting.maintenanceReminderMileageBefore,
            daysBefore: user.notificationSetting.maintenanceReminderDaysBefore,
          }
        : { ...DEFAULT_REMINDER_SETTING },
    }))
  }

  async findOwnedBikes(
    userIds: readonly UserId[]
  ): Promise<MaintenanceReminderTargetBike[]> {
    if (userIds.length === 0) return []

    const myBikes = await this.connection.tUserMyBike.findMany({
      where: { userId: { in: [...userIds] }, ownStatus: 'OWN' },
      orderBy: [{ userId: 'asc' }, { ownedAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        userId: true,
        nickname: true,
        userBike: {
          select: {
            totalMileage: true,
            bike: {
              select: {
                modelName: true,
                manufacturer: { select: { name: true } },
              },
            },
          },
        },
        maintenanceSettings: {
          select: {
            type: true,
            recommendedMileageInterval: true,
            recommendedPeriodMonths: true,
            isEnabled: true,
          },
        },
        maintenanceLogs: {
          select: {
            id: true,
            performedAt: true,
            mileage: true,
            maintenanceItems: { select: { type: true } },
          },
        },
        maintenanceReminders: {
          select: { type: true, maintenanceId: true, stage: true },
        },
      },
    })

    return myBikes.map((myBike) => {
      const myUserBikeId = createMyUserBikeId(myBike.id)
      return {
        userId: createUserId(myBike.userId),
        myUserBikeId,
        nickname: myBike.nickname,
        manufacturerName: myBike.userBike.bike?.manufacturer.name ?? null,
        modelName: myBike.userBike.bike?.modelName ?? null,
        currentMileage: myBike.userBike.totalMileage,
        maintenanceSettings: myBike.maintenanceSettings.map(
          (setting) =>
            new MaintenanceSettingEntity({
              myUserBikeId,
              type: setting.type,
              recommendedMileageInterval: setting.recommendedMileageInterval,
              recommendedPeriodMonths: setting.recommendedPeriodMonths,
              isEnabled: setting.isEnabled,
            })
        ),
        maintenanceLogs: myBike.maintenanceLogs.map((log) => ({
          id: log.id,
          performedAt: log.performedAt,
          mileage: log.mileage,
          types: log.maintenanceItems.map((item) => item.type),
        })),
        sentKeys: myBike.maintenanceReminders.map((reminder) => ({
          type: reminder.type,
          maintenanceId: reminder.maintenanceId,
          stage: reminder.stage,
        })),
      }
    })
  }

  async transaction<T>(
    fn: (writer: IMaintenanceReminderWriter) => Promise<T>
  ): Promise<T> {
    return this._client.$transaction((tx) =>
      fn(new PrismaMaintenanceReminderWriter(tx))
    )
  }

  async markEmailSent(
    reminderIds: readonly string[],
    sentAt: Date
  ): Promise<void> {
    if (reminderIds.length === 0) return
    await this.connection.tUserMyBikeMaintenanceReminder.updateMany({
      where: { id: { in: [...reminderIds] } },
      data: { emailSentAt: sentAt },
    })
  }
}

class PrismaMaintenanceReminderWriter
  extends PrismaRepositoryBase
  implements IMaintenanceReminderWriter
{
  async insertReminders(
    records: readonly MaintenanceReminderRecordInput[]
  ): Promise<RecordedMaintenanceReminder[]> {
    if (records.length === 0) return []

    const rows =
      await this.connection.tUserMyBikeMaintenanceReminder.createManyAndReturn({
        data: records.map((record) => ({
          userMyBikeId: record.myUserBikeId,
          type: record.type,
          maintenanceId: record.maintenanceId,
          stage: record.stage,
        })),
        skipDuplicates: true,
        select: {
          id: true,
          userMyBikeId: true,
          type: true,
          maintenanceId: true,
          stage: true,
        },
      })

    return rows.map((row) => ({
      id: row.id,
      myUserBikeId: createMyUserBikeId(row.userMyBikeId),
      type: row.type,
      maintenanceId: row.maintenanceId,
      stage: row.stage,
    }))
  }

  async createNotification(
    input: MaintenanceReminderNotificationInput
  ): Promise<string> {
    const notification = await this.connection.tNotification.create({
      data: {
        userId: input.userId,
        type: 'BIKE_MAINTENANCE_REMINDER',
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
    await this.connection.tUserMyBikeMaintenanceReminder.updateMany({
      where: { id: { in: [...reminderIds] } },
      data: { notificationId },
    })
  }
}
