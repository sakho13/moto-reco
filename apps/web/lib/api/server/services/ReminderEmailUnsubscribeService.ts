import {
  ApiV1Error,
  type INotificationSettingRepository,
  type IUserRepository,
} from '@repo/shared-domain'
import { createUserId } from '@repo/shared-types'

type UnsubscribeTokenVerifier = {
  /** @returns トークンのユーザーID。正しくなければ null */
  verify(token: string): string | null
}

/**
 * メンテナンス通知メールを、ログインせずに止めるサービス
 */
export class MaintenanceReminderUnsubscribeService {
  constructor(
    private readonly _tokenVerifier: UnsubscribeTokenVerifier,
    private readonly _userRepository: IUserRepository,
    private readonly _notificationSettingRepository: INotificationSettingRepository
  ) {}

  /**
   * トークンのユーザーのメンテナンス通知メールをオフにする
   *
   * @remarks
   * 停止済みでも成功とする。退会済みのユーザーも、復帰後に届かないようオフにする。
   * 完全に削除されたユーザーは何もせず成功とする。
   *
   * @throws {ApiV1Error} INVALID_REQUEST トークンが正しくない場合
   */
  public async unsubscribe(token: string): Promise<void> {
    const verifiedUserId = this._tokenVerifier.verify(token)
    if (!verifiedUserId) {
      throw new ApiV1Error(
        'INVALID_REQUEST',
        'リンクが正しくありません。メール本文のリンクからもう一度開いてください'
      )
    }

    const userId = createUserId(verifiedUserId)
    const user = await this._userRepository.findByIdIncludingInactive(userId)
    if (!user) return

    await this._notificationSettingRepository.stopMaintenanceReminderEmail(
      userId
    )
  }
}
