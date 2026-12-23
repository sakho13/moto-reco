import {
  ApiV1Error,
  type INotificationSettingRepository,
  type IUserRepository,
} from '@repo/shared-domain'
import { createUserId, type ReminderEmailKind } from '@repo/shared-types'

type UnsubscribeTokenVerifier = {
  /** @returns トークンのユーザーID。正しくない（ほかの種類のトークンも）なら null */
  verify(token: string, kind: ReminderEmailKind): string | null
}

/**
 * お知らせメール（メンテナンス通知・保険の満了通知）を、ログインせずに止めるサービス
 */
export class ReminderEmailUnsubscribeService {
  constructor(
    private readonly _tokenVerifier: UnsubscribeTokenVerifier,
    private readonly _userRepository: IUserRepository,
    private readonly _notificationSettingRepository: INotificationSettingRepository
  ) {}

  /**
   * トークンのユーザーの、指定した種類のお知らせメールをオフにする
   *
   * @remarks
   * 停止済みでも成功とする。退会済みのユーザーも、復帰後に届かないようオフにする。
   * 完全に削除されたユーザーは何もせず成功とする。ほかの種類の設定は変えない。
   *
   * @throws {ApiV1Error} INVALID_REQUEST トークンが正しくない場合
   */
  public async unsubscribe(
    token: string,
    kind: ReminderEmailKind
  ): Promise<void> {
    const verifiedUserId = this._tokenVerifier.verify(token, kind)
    if (!verifiedUserId) {
      throw new ApiV1Error(
        'INVALID_REQUEST',
        'リンクが正しくありません。メール本文のリンクからもう一度開いてください'
      )
    }

    const userId = createUserId(verifiedUserId)
    const user = await this._userRepository.findByIdIncludingInactive(userId)
    if (!user) return

    if (kind === 'insurance') {
      await this._notificationSettingRepository.stopInsuranceReminderEmail(
        userId
      )
      return
    }
    await this._notificationSettingRepository.stopMaintenanceReminderEmail(
      userId
    )
  }
}
