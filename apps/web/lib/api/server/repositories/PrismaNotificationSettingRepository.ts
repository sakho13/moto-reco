import {
  type INotificationSettingRepository,
  NotificationSettingEntity,
} from '@repo/shared-domain'
import { createUserId, type UserId } from '@repo/shared-types'
import { PrismaRepositoryBase } from './PrismaRepositoryBase'

type NotificationSettingRow = {
  userId: string
  maintenanceReminderInApp: boolean
  maintenanceReminderEmail: boolean
  maintenanceReminderMileageBefore: number
  maintenanceReminderDaysBefore: number
  insuranceReminderInApp: boolean
  insuranceReminderEmail: boolean
  insuranceReminderDaysBefore: number
}

const mapToEntity = (
  row: NotificationSettingRow
): NotificationSettingEntity => {
  return new NotificationSettingEntity({
    userId: createUserId(row.userId),
    maintenanceReminder: {
      inApp: row.maintenanceReminderInApp,
      email: row.maintenanceReminderEmail,
      mileageBefore: row.maintenanceReminderMileageBefore,
      daysBefore: row.maintenanceReminderDaysBefore,
    },
    insuranceReminder: {
      inApp: row.insuranceReminderInApp,
      email: row.insuranceReminderEmail,
      daysBefore: row.insuranceReminderDaysBefore,
    },
  })
}

/**
 * エンティティを保存する列の値に変換する
 */
const mapToData = (notificationSetting: NotificationSettingEntity) => {
  const { maintenanceReminder, insuranceReminder } = notificationSetting
  return {
    maintenanceReminderInApp: maintenanceReminder.inApp,
    maintenanceReminderEmail: maintenanceReminder.email,
    maintenanceReminderMileageBefore: maintenanceReminder.mileageBefore,
    maintenanceReminderDaysBefore: maintenanceReminder.daysBefore,
    insuranceReminderInApp: insuranceReminder.inApp,
    insuranceReminderEmail: insuranceReminder.email,
    insuranceReminderDaysBefore: insuranceReminder.daysBefore,
  }
}

/**
 * ユーザーの通知設定のPrisma実装
 */
export class PrismaNotificationSettingRepository
  extends PrismaRepositoryBase
  implements INotificationSettingRepository
{
  async findByUserId(
    userId: UserId
  ): Promise<NotificationSettingEntity | null> {
    const row = await this.connection.tUserNotificationSetting.findUnique({
      where: { userId },
    })

    return row ? mapToEntity(row) : null
  }

  async upsert(
    notificationSetting: NotificationSettingEntity
  ): Promise<NotificationSettingEntity> {
    const data = mapToData(notificationSetting)

    const row = await this.connection.tUserNotificationSetting.upsert({
      where: { userId: notificationSetting.userId },
      create: { userId: notificationSetting.userId, ...data },
      update: data,
    })

    return mapToEntity(row)
  }

  async stopMaintenanceReminderEmail(userId: UserId): Promise<void> {
    await this.connection.tUserNotificationSetting.upsert({
      where: { userId },
      create: {
        userId,
        ...mapToData(NotificationSettingEntity.createDefault(userId)),
        maintenanceReminderEmail: false,
      },
      update: { maintenanceReminderEmail: false },
    })
  }

  async stopInsuranceReminderEmail(userId: UserId): Promise<void> {
    await this.connection.tUserNotificationSetting.upsert({
      where: { userId },
      create: {
        userId,
        ...mapToData(NotificationSettingEntity.createDefault(userId)),
        insuranceReminderEmail: false,
      },
      update: { insuranceReminderEmail: false },
    })
  }
}
