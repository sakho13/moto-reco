import type { MyUserBikeId } from './bike'

/**
 * アワード（バッジ）の指標
 *
 * - FUEL_COUNT: 給油回数
 * - TOURING_COUNT: ツーリング記録回数
 * - TOURING_SPOT: 1回のツーリングで立ち寄ったスポットの数（いちばん多いツーリング）
 * - TOURING_DISTANCE: ツーリング走行距離（累計）
 * - BIKE_COUNT: これまでに登録した愛車の台数（売却・譲渡・廃車した愛車も含む）
 * - BIKE_ODOMETER: 愛車総走行距離（オドメーター）
 */
export const AWARD_CATEGORIES = [
  'FUEL_COUNT',
  'TOURING_COUNT',
  'TOURING_SPOT',
  'TOURING_DISTANCE',
  'BIKE_COUNT',
  'BIKE_ODOMETER',
] as const

export type AwardCategory = (typeof AWARD_CATEGORIES)[number]

/**
 * アワードの獲得単位
 *
 * - USER: ユーザー単位（全愛車の合計で判定し、1つだけ獲得できる）
 * - MY_BIKE: 愛車ごと（同じ種類・段階でも愛車の台数分だけ獲得できる）
 */
export const AWARD_SCOPES = ['USER', 'MY_BIKE'] as const

export type AwardScope = (typeof AWARD_SCOPES)[number]

/**
 * バッジの格（金属の種類）
 *
 * - BRONZE: ブロンズ（一〜二段）
 * - SILVER: シルバー（三〜四段）
 * - GOLD: ゴールド（五段から、最後の段の手前まで）
 * - PLATINUM: プラチナ（その指標の最後の段）
 */
export const AWARD_GRADES = ['BRONZE', 'SILVER', 'GOLD', 'PLATINUM'] as const

export type AwardGrade = (typeof AWARD_GRADES)[number]

/** アワードの値の単位 */
export type AwardUnit = '回' | '箇所' | '台' | 'km'

export type UserAwardId = string & { readonly __brand: unique symbol }
export const createUserAwardId = (id: string): UserAwardId => id as UserAwardId

/**
 * アワードの段階1つ分の定義
 */
export type AwardTierDefinition = {
  /** 段階（1始まり） */
  tier: number
  /** 獲得に必要な値（この値以上で獲得） */
  threshold: number
  /** バッジの名前 */
  title: string
  /** バッジの説明 */
  description: string
  /** 距離のたとえ（例: 東京〜大阪くらい）。なければ null */
  analogy: string | null
}

/**
 * 指標1つ分のアワード定義
 */
export type AwardCategoryDefinition = {
  category: AwardCategory
  scope: AwardScope
  /** 指標の名前（例: 給油回数） */
  name: string
  unit: AwardUnit
  /** 段階の定義（しきい値の昇順） */
  tiers: readonly AwardTierDefinition[]
}

/**
 * 獲得済みアワードのキー（指標・段階・獲得単位のキーの組）
 */
export type AwardAchievementKey = {
  category: AwardCategory
  tier: number
  /** USER なら "user"、MY_BIKE なら マイバイクID */
  scopeKey: string
}

/**
 * 判定で新しく獲得したアワード1件分
 */
export type NewlyAchievedAward = AwardAchievementKey & {
  scope: AwardScope
  myUserBikeId: MyUserBikeId | null
}
