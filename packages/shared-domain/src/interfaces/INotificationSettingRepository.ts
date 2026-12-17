import type { UserId } from '@repo/shared-types'
import { NotificationSettingEntity } from '../entities/NotificationSettingEntity'

export interface INotificationSettingRepository {
  /**
   * ユーザーの通知設定を取得する
   *
   * @returns 保存していなければ null
   */
  findByUserId(userId: UserId): Promise<NotificationSettingEntity | null>

  /**
   * 通知設定を保存する。保存済みなら上書きする
   */
  upsert(
    notificationSetting: NotificationSettingEntity
  ): Promise<NotificationSettingEntity>
}
