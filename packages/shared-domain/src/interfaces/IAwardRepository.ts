import type {
  AwardCategory,
  AwardScope,
  MyUserBikeId,
  UserAwardId,
  UserId,
} from '@repo/shared-types'
import type { AwardStatistics } from '../services/AwardEvaluationService'

/**
 * 獲得したアワード1件分の記録
 */
export type UserAwardRecord = {
  id: UserAwardId
  userId: UserId
  category: AwardCategory
  tier: number
  scope: AwardScope
  scopeKey: string
  myUserBikeId: MyUserBikeId | null
  bikeNameSnapshot: string | null
  achievedAt: Date
  seenAt: Date | null
  isRetroactive: boolean
}

/**
 * 獲得したアワードを保存するときの入力
 */
export type CreateUserAwardInput = {
  category: AwardCategory
  tier: number
  scope: AwardScope
  scopeKey: string
  myUserBikeId: MyUserBikeId | null
  bikeNameSnapshot: string | null
  achievedAt: Date
  isRetroactive: boolean
}

/**
 * アワードの判定・表示に使う愛車の要約
 */
export type AwardBikeSummary = {
  myUserBikeId: MyUserBikeId
  bikeName: string
  /** 所有中か */
  isOwned: boolean
  /** オドメーターの値（km） */
  odometerKm: number
}

/**
 * アワード（バッジ）のリポジトリ
 */
export interface IAwardRepository {
  /**
   * ユーザーが獲得したアワードを獲得日時の昇順で取得する
   */
  findAwardsByUserId(userId: UserId): Promise<UserAwardRecord[]>

  /**
   * 獲得演出をまだ見ていないアワードを獲得日時の昇順で取得する
   */
  findUnseenAwards(userId: UserId): Promise<UserAwardRecord[]>

  /**
   * 獲得したアワードを保存する
   *
   * @remarks
   * 同じユーザー・指標・段階・獲得単位のキーの記録があれば保存しない（何度呼んでも結果は同じ）。
   *
   * @returns 新しく保存した件数
   */
  createAwards(
    userId: UserId,
    awards: readonly CreateUserAwardInput[]
  ): Promise<number>

  /**
   * 獲得演出を見たことを記録する
   *
   * @remarks
   * 他のユーザーのアワードや確認済みのアワードは更新しない。
   *
   * @returns 更新した件数
   */
  markAsSeen(
    userId: UserId,
    userAwardIds: readonly UserAwardId[],
    seenAt: Date
  ): Promise<number>

  /**
   * ユーザー単位の統計を集計する
   *
   * @param maxTouringDistanceKm - 1回あたりの距離がこれを超えるツーリングは集計しない
   */
  getUserStatistics(
    userId: UserId,
    maxTouringDistanceKm: number
  ): Promise<AwardStatistics['user']>

  /**
   * ユーザーの愛車を取得する（手放した愛車を含む）
   */
  findBikes(userId: UserId): Promise<AwardBikeSummary[]>

  /**
   * 初回判定を済ませた日時を取得する
   *
   * @returns 未判定なら null
   */
  findAwardsInitializedAt(userId: UserId): Promise<Date | null>

  /**
   * 初回判定を済ませた日時を記録する
   */
  saveAwardsInitializedAt(userId: UserId, initializedAt: Date): Promise<void>
}
