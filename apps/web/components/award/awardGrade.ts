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
