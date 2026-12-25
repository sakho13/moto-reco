import type {
  AwardAchievementKey,
  AwardCategory,
  AwardCategoryDefinition,
  AwardTierDefinition,
  MyUserBikeId,
  NewlyAchievedAward,
} from '@repo/shared-types'
import { AWARD_DEFINITIONS, AWARD_USER_SCOPE_KEY } from '../constants/awards'

/**
 * 愛車1台分の判定用の統計
 */
export type AwardBikeStatistics = {
  myUserBikeId: MyUserBikeId
  /** 所有中か。手放した愛車には新しいバッジを付けない */
  isOwned: boolean
  /** オドメーターの値（km） */
  odometerKm: number
}

/**
 * アワードの判定に使う統計
 */
export type AwardStatistics = {
  user: {
    /** 給油回数 */
    fuelCount: number
    /** 完了したツーリングの回数 */
    touringCount: number
    /** 1回のツーリングで立ち寄ったスポットの数（完了したツーリングのうち、いちばん多いもの） */
    touringMaxSpotCount: number
    /** ツーリング走行距離の合計（km） */
    touringDistanceKm: number
    /** これまでに登録した愛車の台数（売却・譲渡・廃車した愛車も含む） */
    bikeCount: number
  }
  bikes: readonly AwardBikeStatistics[]
}

export type AwardEvaluationInput = {
  statistics: AwardStatistics
  /** 獲得済みのアワード */
  achievedKeys: readonly AwardAchievementKey[]
  /** 判定する指標。省略するとすべての指標を判定する */
  categories?: readonly AwardCategory[]
}

/**
 * 次に獲得できる段階
 */
export type AwardNextTier = {
  tier: number
  threshold: number
  title: string
  /** あといくつで獲得できるか */
  remaining: number
  /** 前の段階から次の段階までの進み具合（0〜1） */
  progressRate: number
}

/**
 * アワード（バッジ）の獲得を判定するドメインサービス
 *
 * @remarks
 * - しきい値以上になった段階のうち、まだ獲得していないものを新しく獲得したとみなす
 * - 一度獲得したバッジは取り消さない（今の値がしきい値を下回っても残す）
 * - 愛車ごとのアワードは、所有中の愛車だけを判定する。手放した愛車の車体は次のオーナーの記録で
 *   総走行距離が進むことがあるため
 */
export class AwardEvaluationService {
  /**
   * 新しく獲得したアワードを判定する
   *
   * @returns 新しく獲得したアワード（定義順・段階の昇順）
   */
  public evaluate(input: AwardEvaluationInput): NewlyAchievedAward[] {
    const achieved = new Set(input.achievedKeys.map(toAchievementKeyString))
    const targets = AWARD_DEFINITIONS.filter(
      (d) => !input.categories || input.categories.includes(d.category)
    )

    const results: NewlyAchievedAward[] = []
    for (const definition of targets) {
      if (definition.scope === 'USER') {
        const value = getUserStatisticValue(
          definition.category,
          input.statistics
        )
        for (const tier of findReachedTiers(definition, value)) {
          const key: AwardAchievementKey = {
            category: definition.category,
            tier: tier.tier,
            scopeKey: AWARD_USER_SCOPE_KEY,
          }
          if (achieved.has(toAchievementKeyString(key))) continue
          results.push({ ...key, scope: 'USER', myUserBikeId: null })
        }
        continue
      }

      for (const bike of input.statistics.bikes) {
        if (!bike.isOwned) continue
        const value = getBikeStatisticValue(definition.category, bike)
        for (const tier of findReachedTiers(definition, value)) {
          const key: AwardAchievementKey = {
            category: definition.category,
            tier: tier.tier,
            scopeKey: bike.myUserBikeId,
          }
          if (achieved.has(toAchievementKeyString(key))) continue
          results.push({
            ...key,
            scope: 'MY_BIKE',
            myUserBikeId: bike.myUserBikeId,
          })
        }
      }
    }
    return results
  }

  /**
   * 次に獲得できる段階を求める
   *
   * @remarks
   * 獲得済みのいちばん上の段階より上で、最初の段階を次の目標とする。
   * 記録を消して今の値が下がっていても、獲得済みの段階には戻らない。
   *
   * @param achievedTiers - 獲得済みの段階
   * @returns すべて獲得済みなら null
   */
  public calculateNextTier(
    definition: AwardCategoryDefinition,
    currentValue: number,
    achievedTiers: readonly number[]
  ): AwardNextTier | null {
    const highestAchieved = Math.max(0, ...achievedTiers)
    const index = definition.tiers.findIndex(
      (t) => t.tier > highestAchieved && !achievedTiers.includes(t.tier)
    )
    if (index === -1) return null

    const next = definition.tiers[index]!
    const previousThreshold =
      index === 0 ? 0 : definition.tiers[index - 1]!.threshold
    const span = next.threshold - previousThreshold
    const rate = span <= 0 ? 1 : (currentValue - previousThreshold) / span

    return {
      tier: next.tier,
      threshold: next.threshold,
      title: next.title,
      remaining: Math.max(0, next.threshold - currentValue),
      progressRate: Math.min(1, Math.max(0, rate)),
    }
  }
}

/**
 * ユーザー単位の指標の今の値を取得する
 */
export function getUserStatisticValue(
  category: AwardCategory,
  statistics: AwardStatistics
): number {
  switch (category) {
    case 'FUEL_COUNT':
      return statistics.user.fuelCount
    case 'TOURING_COUNT':
      return statistics.user.touringCount
    case 'TOURING_SPOT':
      return statistics.user.touringMaxSpotCount
    case 'TOURING_DISTANCE':
      return statistics.user.touringDistanceKm
    case 'BIKE_COUNT':
      return statistics.user.bikeCount
    case 'BIKE_ODOMETER':
      throw new Error(`ユーザー単位の指標ではありません: ${category}`)
  }
}

/**
 * 愛車ごとの指標の今の値を取得する
 */
export function getBikeStatisticValue(
  category: AwardCategory,
  bike: AwardBikeStatistics
): number {
  switch (category) {
    case 'BIKE_ODOMETER':
      return bike.odometerKm
    case 'FUEL_COUNT':
    case 'TOURING_COUNT':
    case 'TOURING_SPOT':
    case 'TOURING_DISTANCE':
    case 'BIKE_COUNT':
      throw new Error(`愛車ごとの指標ではありません: ${category}`)
  }
}

function findReachedTiers(
  definition: AwardCategoryDefinition,
  value: number
): AwardTierDefinition[] {
  return definition.tiers.filter((t) => value >= t.threshold)
}

function toAchievementKeyString(key: AwardAchievementKey): string {
  return `${key.category}:${key.tier}:${key.scopeKey}`
}
