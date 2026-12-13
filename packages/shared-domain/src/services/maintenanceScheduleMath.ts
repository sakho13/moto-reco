import type { MaintenanceType } from '@repo/shared-types'

/** 1日のミリ秒数 */
export const MS_PER_DAY = 24 * 60 * 60 * 1000

/** JST（UTC+9、夏時間なし）の UTC からのずれ */
const JST_OFFSET_MS = 9 * 60 * 60 * 1000

/**
 * 前回の記録の選定に使う整備記録の最小情報
 */
export type MaintenanceLogForSchedule = {
  performedAt: Date
  mileage: number
  types: readonly MaintenanceType[]
}

/**
 * 走行距離の間隔から求めた次の点検
 */
export type MileageSchedule = {
  /** 次の点検の走行距離（km） */
  dueMileage: number
  /** 次の点検までの残り走行距離（km）。負の値は超過 */
  remainingMileage: number
  /** 経過分 ÷ 間隔 */
  progressRatio: number
}

/**
 * 期間の間隔から求めた次の点検
 */
export type PeriodSchedule = {
  /** 次の点検の日時 */
  dueDate: Date
  /** 経過時間 ÷ 間隔 */
  progressRatio: number
}

/**
 * 対象のメンテナンスタイプを含む整備記録のうち、実施日時が最も新しいものを返す。
 * 実施日時が同じ場合は走行距離が大きい方を返す。
 */
export function findLastMaintenanceLog<T extends MaintenanceLogForSchedule>(
  type: MaintenanceType,
  logs: readonly T[]
): T | null {
  let latest: T | null = null

  for (const log of logs) {
    if (!log.types.includes(type)) {
      continue
    }
    if (
      !latest ||
      log.performedAt.getTime() > latest.performedAt.getTime() ||
      (log.performedAt.getTime() === latest.performedAt.getTime() &&
        log.mileage > latest.mileage)
    ) {
      latest = log
    }
  }

  return latest
}

/**
 * 日時に n か月を加算する。
 *
 * @remarks
 * UTC の暦の月で加算する。元の日が加算先の月にない場合（例: 8/31 + 6か月）は
 * 加算先の月の末日にする。時刻は元の日時のまま。
 */
export function addMonths(date: Date, months: number): Date {
  const originalDay = date.getUTCDate()

  const firstOfTargetMonth = new Date(date.getTime())
  firstOfTargetMonth.setUTCDate(1)
  firstOfTargetMonth.setUTCMonth(firstOfTargetMonth.getUTCMonth() + months)

  const lastDayOfTargetMonth = new Date(
    Date.UTC(
      firstOfTargetMonth.getUTCFullYear(),
      firstOfTargetMonth.getUTCMonth() + 1,
      0
    )
  ).getUTCDate()

  const result = new Date(firstOfTargetMonth.getTime())
  result.setUTCDate(Math.min(originalDay, lastDayOfTargetMonth))
  result.setUTCHours(
    date.getUTCHours(),
    date.getUTCMinutes(),
    date.getUTCSeconds(),
    date.getUTCMilliseconds()
  )
  return result
}

/**
 * 前回の記録の走行距離と走行距離の間隔から、次の点検を求める
 */
export function calculateMileageSchedule(
  lastRecord: { mileage: number },
  mileageInterval: number,
  currentMileage: number
): MileageSchedule {
  const dueMileage = lastRecord.mileage + mileageInterval
  return {
    dueMileage,
    remainingMileage: dueMileage - currentMileage,
    progressRatio: (currentMileage - lastRecord.mileage) / mileageInterval,
  }
}

/**
 * 前回の記録の実施日時と期間の間隔（月）から、次の点検を求める
 */
export function calculatePeriodSchedule(
  lastRecord: { performedAt: Date },
  periodMonths: number,
  now: Date
): PeriodSchedule {
  const dueDate = addMonths(lastRecord.performedAt, periodMonths)
  const totalMs = dueDate.getTime() - lastRecord.performedAt.getTime()
  const elapsedMs = now.getTime() - lastRecord.performedAt.getTime()
  return {
    dueDate,
    progressRatio: totalMs > 0 ? elapsedMs / totalMs : 1,
  }
}

/**
 * JST の暦日の年・月・日を返す
 */
export function toJstCalendarDate(date: Date): {
  year: number
  month: number
  day: number
} {
  const shifted = new Date(date.getTime() + JST_OFFSET_MS)
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  }
}

/**
 * `from` の JST の暦日から `to` の JST の暦日までの日数（時刻は見ない。`to` が前なら負）
 */
export function countJstCalendarDays(from: Date, to: Date): number {
  const toJstDayNumber = (date: Date): number =>
    Math.floor((date.getTime() + JST_OFFSET_MS) / MS_PER_DAY)
  return toJstDayNumber(to) - toJstDayNumber(from)
}
