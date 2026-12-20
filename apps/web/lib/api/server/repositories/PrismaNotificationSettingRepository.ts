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
  })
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
    const { maintenanceReminder } = notificationSetting
    const data = {
      maintenanceReminderInApp: maintenanceReminder.inApp,
      maintenanceReminderEmail: maintenanceReminder.email,
      maintenanceReminderMileageBefore: maintenanceReminder.mileageBefore,
      maintenanceReminderDaysBefore: maintenanceReminder.daysBefore,
    }

    const row = await this.connection.tUserNotificationSetting.upsert({
      where: { userId: notificationSetting.userId },
      create: { userId: notificationSetting.userId, ...data },
      update: data,
    })

    return mapToEntity(row)
  }

  async stopMaintenanceReminderEmail(userId: UserId): Promise<void> {
    const { maintenanceReminder } =
      NotificationSettingEntity.createDefault(userId)

    await this.connection.tUserNotificationSetting.upsert({
      where: { userId },
      create: {
        userId,
        maintenanceReminderInApp: maintenanceReminder.inApp,
        maintenanceReminderEmail: false,
        maintenanceReminderMileageBefore: maintenanceReminder.mileageBefore,
        maintenanceReminderDaysBefore: maintenanceReminder.daysBefore,
      },
      update: { maintenanceReminderEmail: false },
    })
  }
}
