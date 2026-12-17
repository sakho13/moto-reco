import {
  DEFAULT_NOTIFICATION_SETTING,
  type MaintenanceReminderSetting,
  type NotificationSetting,
  type UserId,
} from '@repo/shared-types'
import { ApiV1Error } from '../errors/ApiV1Error'

type NotificationSettingEntityValue = NotificationSetting & {
  userId: UserId
}

/**
 * ユーザーの通知設定を表すエンティティ
 *
 * @remarks
 * ユーザーごとに1件。何km前・何日前は1以上の整数とする。
 */
export class NotificationSettingEntity {
  private readonly _userId: UserId
  private readonly _maintenanceReminder: MaintenanceReminderSetting

  constructor(value: NotificationSettingEntityValue) {
    const { mileageBefore, daysBefore } = value.maintenanceReminder

    if (!Number.isInteger(mileageBefore) || mileageBefore <= 0) {
      throw new ApiV1Error(
        'INVALID_REQUEST',
        '何km前は1以上の整数である必要があります'
      )
    }

    if (!Number.isInteger(daysBefore) || daysBefore <= 0) {
      throw new ApiV1Error(
        'INVALID_REQUEST',
        '何日前は1以上の整数である必要があります'
      )
    }

    this._userId = value.userId
    this._maintenanceReminder = { ...value.maintenanceReminder }
  }

  /**
   * 既定値の通知設定を生成する
   */
  public static createDefault(userId: UserId): NotificationSettingEntity {
    return new NotificationSettingEntity({
      userId,
      ...DEFAULT_NOTIFICATION_SETTING,
    })
  }

  public get userId(): UserId {
    return this._userId
  }

  public get maintenanceReminder(): MaintenanceReminderSetting {
    return { ...this._maintenanceReminder }
  }

  public toJson(): NotificationSetting {
    return { maintenanceReminder: { ...this._maintenanceReminder } }
  }
}
