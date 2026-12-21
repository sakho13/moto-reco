import type {
  AwardCategory,
  AwardCategoryDefinition,
  AwardGrade,
} from '@repo/shared-types'

/**
 * ユーザー単位のアワードの獲得単位のキー
 *
 * @remarks
 * 愛車ごとのアワードはマイバイクIDをキーにする。
 */
export const AWARD_USER_SCOPE_KEY = 'user'

/**
 * ツーリング走行距離の集計に含める1回あたりの上限（km）
 *
 * @remarks
 * バッジは取り消さないため、桁の打ち間違いで一気に上の段階が付かないよう、
 * これを超えるツーリングは入力ミスの可能性があるとみなして集計しない。
 */
export const AWARD_TOURING_DISTANCE_MAX_PER_TOURING_KM = 3_000

/**
 * アワード（バッジ）の定義マスタ
 *
 * @remarks
 * - 段階はしきい値の昇順に並べる。tier は 1 始まりの連番
 * - 愛車ごとのアワードを増やすときは scope: 'MY_BIKE' の定義を足し、
 *   `AwardStatistics` の愛車ごとの値と判定の集計を対応させる
 * - 獲得済みの記録は category と tier で持つため、既存の段階のしきい値や順番を変えるときは注意する
 */
export const AWARD_DEFINITIONS: readonly AwardCategoryDefinition[] = [
  {
    category: 'FUEL_COUNT',
    scope: 'USER',
    name: '給油回数',
    unit: '回',
    tiers: [
      {
        tier: 1,
        threshold: 1,
        title: '初給油',
        description: 'はじめての給油を記録した',
        analogy: null,
      },
      {
        tier: 2,
        threshold: 5,
        title: '給油の手習い',
        description: '給油を5回記録した',
        analogy: null,
      },
      {
        tier: 3,
        threshold: 10,
        title: '給油の心得',
        description: '給油を10回記録した',
        analogy: null,
      },
      {
        tier: 4,
        threshold: 30,
        title: '給油の熟練',
        description: '給油を30回記録した',
        analogy: null,
      },
      {
        tier: 5,
        threshold: 50,
        title: '給油の達人',
        description: '給油を50回記録した',
        analogy: null,
      },
      {
        tier: 6,
        threshold: 100,
        title: '給油百回',
        description: '給油を100回記録した',
        analogy: null,
      },
      {
        tier: 7,
        threshold: 200,
        title: '給油の大御所',
        description: '給油を200回記録した',
        analogy: null,
      },
    ],
  },
  {
    category: 'TOURING_COUNT',
    scope: 'USER',
    name: 'ツーリング回数',
    unit: '回',
    tiers: [
      {
        tier: 1,
        threshold: 1,
        title: '初ツーリング',
        description: 'はじめてのツーリングを記録した',
        analogy: null,
      },
      {
        tier: 2,
        threshold: 5,
        title: '旅の手習い',
        description: 'ツーリングを5回記録した',
        analogy: null,
      },
      {
        tier: 3,
        threshold: 10,
        title: '旅慣れ',
        description: 'ツーリングを10回記録した',
        analogy: null,
      },
      {
        tier: 4,
        threshold: 30,
        title: '週末の旅人',
        description: 'ツーリングを30回記録した',
        analogy: null,
      },
      {
        tier: 5,
        threshold: 50,
        title: '旅の達人',
        description: 'ツーリングを50回記録した',
        analogy: null,
      },
      {
        tier: 6,
        threshold: 100,
        title: '百旅の人',
        description: 'ツーリングを100回記録した',
        analogy: null,
      },
    ],
  },
  {
    category: 'TOURING_SPOT',
    scope: 'USER',
    name: '寄り道',
    unit: '箇所',
    tiers: [
      {
        tier: 1,
        threshold: 1,
        title: 'はじめての寄り道',
        description: 'ツーリングでスポットに立ち寄った',
        analogy: null,
      },
      {
        tier: 2,
        threshold: 3,
        title: '寄り道好き',
        description: '1回のツーリングで3か所に立ち寄った',
        analogy: null,
      },
      {
        tier: 3,
        threshold: 5,
        title: '寄り道上手',
        description: '1回のツーリングで5か所に立ち寄った',
        analogy: null,
      },
      {
        tier: 4,
        threshold: 8,
        title: '寄り道の達人',
        description: '1回のツーリングで8か所に立ち寄った',
        analogy: null,
      },
      {
        tier: 5,
        threshold: 12,
        title: '寄り道の極み',
        description: '1回のツーリングで12か所に立ち寄った',
        analogy: null,
      },
    ],
  },
  {
    category: 'TOURING_DISTANCE',
    scope: 'USER',
    name: 'ツーリング走行距離',
    unit: 'km',
    tiers: [
      {
        tier: 1,
        threshold: 100,
        title: 'はじめの百キロ',
        description: 'ツーリングで合わせて100km走った',
        analogy: '東京〜箱根くらい',
      },
      {
        tier: 2,
        threshold: 500,
        title: '東海道を往く',
        description: 'ツーリングで合わせて500km走った',
        analogy: '東京〜大阪くらい',
      },
      {
        tier: 3,
        threshold: 1_000,
        title: '千キロの旅',
        description: 'ツーリングで合わせて1,000km走った',
        analogy: '東京〜福岡くらい',
      },
      {
        tier: 4,
        threshold: 3_000,
        title: '日本縦断',
        description: 'ツーリングで合わせて3,000km走った',
        analogy: '日本縦断くらい',
      },
      {
        tier: 5,
        threshold: 10_000,
        title: '一万キロの旅人',
        description: 'ツーリングで合わせて10,000km走った',
        analogy: '地球4分の1周くらい',
      },
      {
        tier: 6,
        threshold: 40_075,
        title: '地球一周',
        description: 'ツーリングで合わせて40,075km走った',
        analogy: '地球一周',
      },
    ],
  },
  {
    category: 'BIKE_COUNT',
    scope: 'USER',
    name: '愛車の登録',
    unit: '台',
    tiers: [
      {
        tier: 1,
        threshold: 1,
        title: 'はじめての愛車',
        description: '愛車を登録した',
        analogy: null,
      },
      {
        tier: 2,
        threshold: 2,
        title: '二台目の愛車',
        description: 'これまでに愛車を2台登録した',
        analogy: null,
      },
      {
        tier: 3,
        threshold: 3,
        title: '三台目の愛車',
        description: 'これまでに愛車を3台登録した',
        analogy: null,
      },
      {
        tier: 4,
        threshold: 5,
        title: '愛車遍歴',
        description: 'これまでに愛車を5台登録した',
        analogy: null,
      },
      {
        tier: 5,
        threshold: 10,
        title: '十台の愛車遍歴',
        description: 'これまでに愛車を10台登録した',
        analogy: null,
      },
    ],
  },
  {
    category: 'BIKE_ODOMETER',
    scope: 'MY_BIKE',
    name: '愛車総走行距離',
    unit: 'km',
    tiers: [
      {
        tier: 1,
        threshold: 1_000,
        title: '慣らし完了',
        description: '愛車のオドメーターが1,000kmに届いた',
        analogy: null,
      },
      {
        tier: 2,
        threshold: 5_000,
        title: '五千キロ',
        description: '愛車のオドメーターが5,000kmに届いた',
        analogy: null,
      },
      {
        tier: 3,
        threshold: 10_000,
        title: '一万キロ到達',
        description: '愛車のオドメーターが10,000kmに届いた',
        analogy: null,
      },
      {
        tier: 4,
        threshold: 30_000,
        title: '三万キロの相棒',
        description: '愛車のオドメーターが30,000kmに届いた',
        analogy: null,
      },
      {
        tier: 5,
        threshold: 50_000,
        title: '五万キロの相棒',
        description: '愛車のオドメーターが50,000kmに届いた',
        analogy: null,
      },
      {
        tier: 6,
        threshold: 100_000,
        title: '十万キロ',
        description: '愛車のオドメーターが100,000kmに届いた',
        analogy: null,
      },
    ],
  },
] as const

/**
 * 指標のアワード定義を取得する
 *
 * @throws 定義がない指標のとき
 */
export function getAwardDefinition(
  category: AwardCategory
): AwardCategoryDefinition {
  const definition = AWARD_DEFINITIONS.find((d) => d.category === category)
  if (!definition) {
    throw new Error(`アワードの定義がありません: ${category}`)
  }
  return definition
}

/** バッジの格の表示名 */
export const AWARD_GRADE_LABELS: Readonly<Record<AwardGrade, string>> = {
  BRONZE: 'ブロンズ',
  SILVER: 'シルバー',
  GOLD: 'ゴールド',
  PLATINUM: 'プラチナ',
}

/**
 * 段階からバッジの格を求める
 *
 * @remarks
 * 指標ごとに段階の数は違う（5〜7段階）が、一〜二段はブロンズ・三〜四段はシルバーと
 * 序盤の区切りは揃え、最後の段はどの指標でもプラチナにして「極めた」証にする。
 * 最後の段の手前は、段階の少ない指標でもゴールドにして、どの指標でも4つの格がそろうようにする。
 *
 * @param tier - 段階（1始まり）
 * @param totalTierCount - その指標の段階の数
 */
export function getAwardGrade(
  tier: number,
  totalTierCount: number
): AwardGrade {
  if (tier >= totalTierCount) return 'PLATINUM'
  if (tier === totalTierCount - 1) return 'GOLD'
  if (tier <= 2) return 'BRONZE'
  if (tier <= 4) return 'SILVER'
  return 'GOLD'
}

/**
 * 指標と段階からバッジの格を求める
 */
export function getAwardGradeOf(
  category: AwardCategory,
  tier: number
): AwardGrade {
  return getAwardGrade(tier, getAwardDefinition(category).tiers.length)
}
