import {
  DEFAULT_NOTIFICATION_SETTING,
  type InsuranceReminderSetting,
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
 * ユーザーごとに1件。何km前・何日前（メンテナンス・保険とも）は1以上の整数とする。
 */
export class NotificationSettingEntity {
  private readonly _userId: UserId
  private readonly _maintenanceReminder: MaintenanceReminderSetting
  private readonly _insuranceReminder: InsuranceReminderSetting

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

    const insuranceDaysBefore = value.insuranceReminder.daysBefore
    if (!Number.isInteger(insuranceDaysBefore) || insuranceDaysBefore <= 0) {
      throw new ApiV1Error(
        'INVALID_REQUEST',
        '保険の満了の何日前は1以上の整数である必要があります'
      )
    }

    this._userId = value.userId
    this._maintenanceReminder = { ...value.maintenanceReminder }
    this._insuranceReminder = { ...value.insuranceReminder }
  }

  /**
   * 既定値の通知設定を生成する
   */
  public static createDefault(userId: UserId): NotificationSettingEntity {
    return new NotificationSettingEntity({
      userId,
      maintenanceReminder: {
        ...DEFAULT_NOTIFICATION_SETTING.maintenanceReminder,
      },
      insuranceReminder: { ...DEFAULT_NOTIFICATION_SETTING.insuranceReminder },
    })
  }

  /**
   * 通知の種類ごとに設定を差し替えた、新しいエンティティを返す
   *
   * @remarks
   * 指定しなかった種類は今の値のまま。
   */
  public withChanges(
    changes: Partial<NotificationSetting>
  ): NotificationSettingEntity {
    return new NotificationSettingEntity({
      userId: this._userId,
      maintenanceReminder:
        changes.maintenanceReminder ?? this._maintenanceReminder,
      insuranceReminder: changes.insuranceReminder ?? this._insuranceReminder,
    })
  }

  public get userId(): UserId {
    return this._userId
  }

  public get maintenanceReminder(): MaintenanceReminderSetting {
    return { ...this._maintenanceReminder }
  }

  public get insuranceReminder(): InsuranceReminderSetting {
    return { ...this._insuranceReminder }
  }

  public toJson(): NotificationSetting {
    return {
      maintenanceReminder: { ...this._maintenanceReminder },
      insuranceReminder: { ...this._insuranceReminder },
    }
  }
}
