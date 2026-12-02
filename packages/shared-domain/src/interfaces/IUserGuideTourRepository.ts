import type { UserId } from '@repo/shared-types'

/**
 * 使い方の案内（吹き出しツアー）を閉じた記録のリポジトリ
 */
export interface IUserGuideTourRepository {
  /**
   * 案内を閉じた日時を取得する
   *
   * @returns 閉じていなければ null
   */
  findDismissedAt(userId: UserId): Promise<Date | null>

  /**
   * 案内を閉じた日時を記録する
   *
   * @remarks
   * 記録済みのときは上書きせず、最初に記録した日時を返す。
   */
  saveDismissedAt(userId: UserId, dismissedAt: Date): Promise<Date>
}
