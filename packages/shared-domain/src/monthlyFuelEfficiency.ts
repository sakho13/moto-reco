/**
 * 月ごとの燃費（最高・最低・平均）と全体平均を集計する純粋関数群
 *
 * @remarks
 * 平均はいずれも距離加重平均（区間距離の合計 ÷ 区間給油量の合計）で算出する。
 * 1区間の燃費は、その区間を締めた満タン給油の給油日が属する月に数える。
 * 月の境目は実行環境のタイムゾーン（ブラウザのローカル時刻）で判定する。
 */

import {
  type BridgedAverageEfficiencyTarget,
  roundToOneDecimal,
} from './fuelLogSheet'
import { FuelEfficiencyCalculationService } from './services/FuelEfficiencyCalculationService'

const fuelEfficiencyCalculationService = new FuelEfficiencyCalculationService()

/** 「いつもどおり」とみなす、全体平均からのずれの割合 */
const USUAL_RANGE_RATIO = 0.05

/** グラフの目盛りの間隔の候補 (km/L) */
const AXIS_STEPS = [1, 2, 5, 10, 20, 50, 100]

/** 目盛りの区切りの数の上限 */
const MAX_AXIS_INTERVALS = 4

/** 年月 */
export type YearMonth = {
  year: number
  /** 1〜12 */
  month: number
}

/** 1回の給油の燃費 */
export type FuelEfficiencyRecord = {
  fuelLogId: string
  refueledAt: string
  /** 燃費 (km/L, 丸めなし) */
  fuelEfficiency: number
}

/** 1か月分の燃費の集計 */
export type MonthlyFuelEfficiency = {
  /** その月の給油回数（燃費を算出できない給油を含む） */
  refuelCount: number
  /** 燃費を算出できた給油の回数 */
  measuredCount: number
  /** 距離加重平均の燃費 (km/L, 丸めなし)。算出できる給油が無ければ null */
  average: number | null
  /** 最も燃費が良かった給油。算出できる給油が無ければ null */
  best: FuelEfficiencyRecord | null
  /** 最も燃費が悪かった給油。算出できる給油が無ければ null */
  worst: FuelEfficiencyRecord | null
}

export type MonthlyFuelEfficiencySummary = {
  /** 全記録の距離加重平均の燃費 (km/L, 丸めなし)。算出できる給油が無ければ null */
  overallAverage: number | null
  /** 全記録のうち、燃費を算出できた給油の回数 */
  measuredCount: number
  /** 月の通し番号（{@link toMonthIndex}）をキーとした月ごとの集計。給油が無い月は含まない */
  months: ReadonlyMap<number, MonthlyFuelEfficiency>
}

export type FuelEfficiencyLevel = 'lower' | 'usual' | 'higher'

export type OverallAverageComparison = {
  level: FuelEfficiencyLevel
  /** 表示値（小数第1位）どうしの差 (km/L)。正なら全体平均より良い */
  diff: number
}

export type FuelEfficiencyAxis = {
  min: number
  max: number
  ticks: number[]
}

type MonthAccumulator = {
  refuelCount: number
  distance: number
  amount: number
  records: FuelEfficiencyRecord[]
}

/** 年月を、前後の月との加減算ができる通し番号に変換する */
export function toMonthIndex({ year, month }: YearMonth): number {
  return year * 12 + (month - 1)
}

/** {@link toMonthIndex} の通し番号を年月に戻す */
export function toYearMonth(monthIndex: number): YearMonth {
  return { year: Math.floor(monthIndex / 12), month: (monthIndex % 12) + 1 }
}

/** 日時が属する月の通し番号を求める（ローカル時刻で判定する） */
export function getMonthIndex(date: Date): number {
  return toMonthIndex({ year: date.getFullYear(), month: date.getMonth() + 1 })
}

/**
 * 給油履歴の全件から、月ごとの燃費と全体平均を集計する
 *
 * @param allLogs 同一バイクの給油履歴の全件（順不同で可）。一部だけを渡すと
 * 直前の満タン給油を参照できず、区間の燃費が正しく算出できない
 */
export function summarizeMonthlyFuelEfficiency(
  allLogs: readonly BridgedAverageEfficiencyTarget[]
): MonthlyFuelEfficiencySummary {
  const orderedByMileageAsc = [...allLogs].sort(
    (a, b) =>
      a.mileage - b.mileage ||
      new Date(a.refueledAt).getTime() - new Date(b.refueledAt).getTime()
  )
  const details =
    fuelEfficiencyCalculationService.calculateDetails(orderedByMileageAsc)

  const accumulators = new Map<number, MonthAccumulator>()
  let totalDistance = 0
  let totalAmount = 0
  let measuredCount = 0

  for (const log of orderedByMileageAsc) {
    const monthIndex = getMonthIndex(new Date(log.refueledAt))
    const accumulator = accumulators.get(monthIndex) ?? {
      refuelCount: 0,
      distance: 0,
      amount: 0,
      records: [],
    }
    accumulators.set(monthIndex, accumulator)
    accumulator.refuelCount += 1

    const interval = details.get(log.fuelLogId) ?? null
    if (interval === null) continue

    accumulator.distance += interval.distance
    accumulator.amount += interval.amount
    accumulator.records.push({
      fuelLogId: log.fuelLogId,
      refueledAt: log.refueledAt,
      fuelEfficiency: interval.distance / interval.amount,
    })
    totalDistance += interval.distance
    totalAmount += interval.amount
    measuredCount += 1
  }

  const months = new Map<number, MonthlyFuelEfficiency>()
  for (const [monthIndex, accumulator] of accumulators) {
    const ranked = [...accumulator.records].sort(
      (a, b) => b.fuelEfficiency - a.fuelEfficiency
    )
    months.set(monthIndex, {
      refuelCount: accumulator.refuelCount,
      measuredCount: ranked.length,
      average:
        accumulator.amount > 0
          ? accumulator.distance / accumulator.amount
          : null,
      best: ranked[0] ?? null,
      worst: ranked[ranked.length - 1] ?? null,
    })
  }

  return {
    overallAverage: totalAmount > 0 ? totalDistance / totalAmount : null,
    measuredCount,
    months,
  }
}

/**
 * 月の平均燃費を全体平均と比べる
 *
 * @remarks
 * 全体平均の前後5%以内を「いつもどおり」とする。
 * 差は画面に出す値と合うよう、丸めた値どうしで取る。
 */
export function compareWithOverallAverage(
  average: number,
  overallAverage: number
): OverallAverageComparison {
  const diff = roundToOneDecimal(
    roundToOneDecimal(average) - roundToOneDecimal(overallAverage)
  )

  if (average < overallAverage * (1 - USUAL_RANGE_RATIO)) {
    return { level: 'lower', diff }
  }
  if (average > overallAverage * (1 + USUAL_RANGE_RATIO)) {
    return { level: 'higher', diff }
  }
  return { level: 'usual', diff }
}

/**
 * 燃費の値がすべて収まる、きりのよいグラフの縦軸を組み立てる
 *
 * @returns 値が1つも無ければ null
 */
export function buildFuelEfficiencyAxis(
  values: readonly number[]
): FuelEfficiencyAxis | null {
  if (values.length === 0) return null

  const lowest = Math.min(...values)
  const highest = Math.max(...values)
  const fallbackStep = Math.ceil((highest - lowest) / MAX_AXIS_INTERVALS) || 1

  const buildRange = (step: number) => {
    const min = Math.max(Math.floor(lowest / step) * step, 0)
    const ceiled = Math.ceil(highest / step) * step
    return { min, max: ceiled > min ? ceiled : min + step }
  }

  const step =
    AXIS_STEPS.find((candidate) => {
      const { min, max } = buildRange(candidate)
      return (max - min) / candidate <= MAX_AXIS_INTERVALS
    }) ?? fallbackStep
  const { min, max } = buildRange(step)

  const ticks: number[] = []
  for (let tick = min; tick <= max; tick += step) {
    ticks.push(tick)
  }

  return { min, max, ticks }
}
