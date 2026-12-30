import { describe, expect, test } from 'vitest'
import { calculateBridgedAverageEfficiency } from '@repo/shared-domain/fuelLogSheet'
import {
  buildFuelEfficiencyAxis,
  compareWithOverallAverage,
  getMonthIndex,
  summarizeMonthlyFuelEfficiency,
  toMonthIndex,
  toYearMonth,
} from '@repo/shared-domain/monthlyFuelEfficiency'

function createLog(
  fuelLogId: string,
  refueledAt: string,
  mileage: number,
  amount: number,
  isFullTank = true
) {
  return { fuelLogId, refueledAt, mileage, amount, isFullTank }
}

const NOVEMBER = toMonthIndex({ year: 2026, month: 11 })
const DECEMBER = toMonthIndex({ year: 2026, month: 12 })

describe('月の通し番号', () => {
  test('年をまたいで連続し、年月に戻せる', () => {
    const january = toMonthIndex({ year: 2027, month: 1 })

    expect(january - DECEMBER).toBe(1)
    expect(toYearMonth(DECEMBER)).toEqual({ year: 2026, month: 12 })
    expect(toYearMonth(january)).toEqual({ year: 2027, month: 1 })
  })

  test('月初と月末の日時をその月に数える', () => {
    expect(getMonthIndex(new Date('2026-12-01T00:00:00'))).toBe(DECEMBER)
    expect(getMonthIndex(new Date('2026-12-31T23:59:59'))).toBe(DECEMBER)
  })
})

describe('summarizeMonthlyFuelEfficiency', () => {
  test('給油が無い場合は平均がnullで、月の集計も空になる', () => {
    const summary = summarizeMonthlyFuelEfficiency([])

    expect(summary.overallAverage).toBeNull()
    expect(summary.measuredCount).toBe(0)
    expect(summary.months.size).toBe(0)
  })

  test('月の最高・最低・平均と全体平均を算出する', () => {
    const logs = [
      createLog('first', '2026-11-01T10:00:00', 1000, 5),
      createLog('nov', '2026-11-20T10:00:00', 1300, 5), // 300km / 5L = 60
      createLog('dec-low', '2026-12-05T10:00:00', 1500, 5), // 200km / 5L = 40
      createLog('dec-high', '2026-12-20T10:00:00', 2000, 10), // 500km / 10L = 50
    ]

    const summary = summarizeMonthlyFuelEfficiency(logs)
    const december = summary.months.get(DECEMBER)

    expect(december?.best?.fuelLogId).toBe('dec-high')
    expect(december?.best?.fuelEfficiency).toBe(50)
    expect(december?.worst?.fuelLogId).toBe('dec-low')
    expect(december?.worst?.fuelEfficiency).toBe(40)
    // 単純平均の45ではなく、700km / 15L の距離加重平均になる
    expect(december?.average).toBeCloseTo(700 / 15)
    expect(summary.overallAverage).toBeCloseTo(1000 / 20)
    expect(summary.measuredCount).toBe(3)
  })

  test('全体平均は愛車カルテの平均燃費と同じ値になる', () => {
    const logs = [
      createLog('a', '2026-10-01T10:00:00', 1000, 5),
      createLog('b', '2026-11-01T10:00:00', 1210, 4.2),
      createLog('c', '2026-11-20T10:00:00', 1300, 2, false),
      createLog('d', '2026-12-01T10:00:00', 1555, 4.7),
    ]

    const { overallAverage } = summarizeMonthlyFuelEfficiency(logs)

    expect(overallAverage).toBe(
      calculateBridgedAverageEfficiency(
        logs,
        new Set(logs.map((log) => log.fuelLogId))
      )
    )
  })

  test('初回給油だけの月は、給油回数に数えるが平均はnullになる', () => {
    const summary = summarizeMonthlyFuelEfficiency([
      createLog('first', '2026-11-01T10:00:00', 1000, 5),
    ])

    expect(summary.months.get(NOVEMBER)).toEqual({
      refuelCount: 1,
      measuredCount: 0,
      average: null,
      best: null,
      worst: null,
    })
  })

  test('月をまたぐ継ぎ足しは、次の満タン給油の月に合算する', () => {
    const summary = summarizeMonthlyFuelEfficiency([
      createLog('first', '2026-11-01T10:00:00', 1000, 5),
      createLog('partial', '2026-11-30T10:00:00', 1100, 2, false),
      createLog('full', '2026-12-05T10:00:00', 1250, 3),
    ])

    expect(summary.months.get(NOVEMBER)?.measuredCount).toBe(0)
    expect(summary.months.get(DECEMBER)?.average).toBe(250 / 5)
  })

  test('給油履歴の並び順によらず同じ結果になる', () => {
    const logs = [
      createLog('a', '2026-11-01T10:00:00', 1000, 5),
      createLog('b', '2026-11-20T10:00:00', 1300, 5),
      createLog('c', '2026-12-05T10:00:00', 1500, 5),
    ]

    expect(summarizeMonthlyFuelEfficiency([...logs].reverse())).toEqual(
      summarizeMonthlyFuelEfficiency(logs)
    )
  })
})

describe('compareWithOverallAverage', () => {
  test('全体平均の前後5%以内は「いつもどおり」とする', () => {
    expect(compareWithOverallAverage(47.5, 50).level).toBe('usual')
    expect(compareWithOverallAverage(52.5, 50).level).toBe('usual')
    expect(compareWithOverallAverage(47.4, 50).level).toBe('lower')
    expect(compareWithOverallAverage(52.6, 50).level).toBe('higher')
  })

  test('差は画面に出る小数第1位の値どうしで取る', () => {
    // 表示は 22.0 と 20.2。丸める前の差は約1.87
    expect(compareWithOverallAverage(22.0339, 20.1613).diff).toBe(1.8)
  })
})

describe('buildFuelEfficiencyAxis', () => {
  test('値が無い場合はnullを返す', () => {
    expect(buildFuelEfficiencyAxis([])).toBeNull()
  })

  test('きりのよい目盛りですべての値を収める', () => {
    expect(buildFuelEfficiencyAxis([47.1, 61.1, 54.6])).toEqual({
      min: 45,
      max: 65,
      ticks: [45, 50, 55, 60, 65],
    })
  })

  test('値が1つだけでも幅のある範囲を返す', () => {
    expect(buildFuelEfficiencyAxis([50])).toEqual({
      min: 50,
      max: 51,
      ticks: [50, 51],
    })
  })

  test('桁の外れた値があっても目盛りが増えすぎない', () => {
    const axis = buildFuelEfficiencyAxis([20, 5000])

    expect(axis?.max).toBeGreaterThanOrEqual(5000)
    expect(axis?.ticks.length).toBeLessThanOrEqual(6)
  })
})
