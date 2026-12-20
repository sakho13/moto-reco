import {
  ApiV1Error,
  type INotificationSettingRepository,
  NotificationSettingEntity,
  type UserEntity,
} from '@repo/shared-domain'
import type { NotificationSetting, UserId } from '@repo/shared-types'

type UpdateNotificationSettingParams = {
  user: UserEntity
  notificationSetting: NotificationSetting
}

/**
 * 通知設定サービス
 *
 * ユーザーの通知設定の取得と更新を担当
 */
export class NotificationSettingService {
  constructor(
    private notificationSettingRepository: INotificationSettingRepository
  ) {}

  /**
   * 通知設定を取得する
   *
   * @returns 保存していなければ既定値
   */
  public async getNotificationSetting(
    userId: UserId
  ): Promise<NotificationSetting> {
    const entity =
      (await this.notificationSettingRepository.findByUserId(userId)) ??
      NotificationSettingEntity.createDefault(userId)

    return entity.toJson()
  }

  /**
   * 通知設定を更新する
   *
   * @returns 更新後の通知設定
   * @throws ApiV1Error 通知を利用できないアカウント(FORBIDDEN)、値が不正な場合(INVALID_REQUEST)
   */
  public async updateNotificationSetting(
    params: UpdateNotificationSettingParams
  ): Promise<NotificationSetting> {
    const { user, notificationSetting } = params

    if (!user.limits.canUse('maintenanceReminder')) {
      throw new ApiV1Error(
        'FORBIDDEN',
        user.limits.featureDeniedMessage('maintenanceReminder')
      )
    }

    const saved = await this.notificationSettingRepository.upsert(
      new NotificationSettingEntity({ userId: user.id, ...notificationSetting })
    )

    return saved.toJson()
  }
}
