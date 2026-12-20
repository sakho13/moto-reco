/**
 * バッジの格（段階を色で表す区分）
 *
 * - vermilion: 朱（段階1〜2）
 * - indigo: 藍（段階3〜4）
 * - gold: 金（段階5〜）
 */
export type AwardGrade = 'vermilion' | 'indigo' | 'gold'

/**
 * 段階からバッジの格を求める
 *
 * @remarks
 * 指標ごとに段階の数は違う（6〜7段階）が、序盤・中盤・終盤の区切りは揃えて
 * どの指標でも「金のバッジ」が上位の証になるようにする。
 */
export function getAwardGrade(tier: number): AwardGrade {
  if (tier <= 2) return 'vermilion'
  if (tier <= 4) return 'indigo'
  return 'gold'
}

const KANJI_NUMERALS = [
  '一',
  '二',
  '三',
  '四',
  '五',
  '六',
  '七',
  '八',
  '九',
  '十',
]

/**
 * 段階を漢数字の「〇段」で表す
 */
export function formatAwardTier(tier: number): string {
  return `${KANJI_NUMERALS[tier - 1] ?? String(tier)}段`
}

/**
 * 値を単位つきで表す（例: 1,200km / 5回）
 */
export function formatAwardValue(value: number, unit: string): string {
  return `${value.toLocaleString()}${unit}`
}
