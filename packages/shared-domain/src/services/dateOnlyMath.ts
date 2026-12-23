const MS_PER_DAY = 24 * 60 * 60 * 1000
const JST_OFFSET_MS = 9 * 60 * 60 * 1000

/**
 * `YYYY-MM-DD` を、その暦日の UTC 0時の通し日数に変換する
 */
const toDayNumber = (dateOnly: string): number =>
  Math.floor(Date.parse(`${dateOnly}T00:00:00Z`) / MS_PER_DAY)

/**
 * 時刻を JST の暦日（`YYYY-MM-DD`）に変換する
 */
export function toJstDateOnly(date: Date): string {
  return new Date(date.getTime() + JST_OFFSET_MS).toISOString().slice(0, 10)
}

/**
 * 2つの暦日（`YYYY-MM-DD`）の差を日数で返す（`to - from`）
 */
export function countDateOnlyDays(from: string, to: string): number {
  return toDayNumber(to) - toDayNumber(from)
}

/**
 * 暦日（`YYYY-MM-DD`）に日数を足した暦日を返す
 */
export function addDaysToDateOnly(dateOnly: string, days: number): string {
  return new Date((toDayNumber(dateOnly) + days) * MS_PER_DAY)
    .toISOString()
    .slice(0, 10)
}
