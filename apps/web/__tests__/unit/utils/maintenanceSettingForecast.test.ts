import { describe, expect, it } from 'vitest'
import type { MaintenanceScheduleLogSummary } from '@repo/shared-domain'
import type {
  ApiResponseMaintenanceScheduleList,
  MaintenanceItem,
} from '@repo/shared-types'
import {
  buildMileageDraft,
  buildMileageRulerScale,
  buildPeriodDraft,
  buildRowForecast,
  formatDefaultInterval,
  formatDueMonth,
  formatRemainingDays,
  formatRemainingMileage,
  toScheduleLogs,
} from '@/components/maintenance-setting/maintenanceSettingForecast'

const NOW = new Date('2026-12-15T12:00:00Z')

function engineOil(overrides: Partial<MaintenanceItem> = {}): MaintenanceItem {
  return {
    id: 'bike_ENGINE_OIL',
    type: 'ENGINE_OIL',
    category: 'ENGINE',
    typeName: 'エンジンオイル',
    categoryName: 'エンジン',
    recommendedMileageInterval: 3000,
    recommendedPeriodMonths: 6,
    defaultRecommendedMileageInterval: 3000,
    defaultRecommendedPeriodMonths: 6,
    isEnabled: true,
    isCustomized: false,
    ...overrides,
  }
}

function oilLog(
  performedAt: string,
  mileage: number
): MaintenanceScheduleLogSummary {
  return { performedAt: new Date(performedAt), mileage, types: ['ENGINE_OIL'] }
}

describe('toScheduleLogs', () => {
  it('前回の記録がある項目だけを、実施日・走行距離・項目の種別に変換する', () => {
    const schedule: ApiResponseMaintenanceScheduleList = [
      {
        type: 'ENGINE_OIL',
        category: 'ENGINE',
        typeName: 'エンジンオイル',
        categoryName: 'エンジン',
        basis: 'MILEAGE',
        remainingMileage: 1500,
        dueDate: null,
        remainingDays: null,
        lastRecord: { performedAt: '2026-10-15T12:00:00Z', mileage: 10980 },
        status: 'OK',
      },
      {
        type: 'OIL_CLEANER',
        category: 'ENGINE',
        typeName: 'オイルフィルター',
        categoryName: 'エンジン',
        basis: null,
        remainingMileage: null,
        dueDate: null,
        remainingDays: null,
        lastRecord: null,
        status: 'NO_RECORD',
      },
    ]

    expect(toScheduleLogs(schedule)).toEqual([
      {
        performedAt: new Date('2026-10-15T12:00:00Z'),
        mileage: 10980,
        types: ['ENGINE_OIL'],
      },
    ])
  })
})

describe('buildRowForecast', () => {
  it('走行距離が先に来るときは、次の距離・残り・進み具合を返す', () => {
    const logs = [oilLog('2026-11-15T12:00:00Z', 10980)]

    expect(buildRowForecast(engineOil(), logs, 12480, NOW)).toEqual({
      kind: 'mileage',
      dueMileage: 13980,
      remainingMileage: 1500,
      progress: 0.5,
    })
  })

  it('期間が先に来るときは、次の時期と残り日数を返す', () => {
    const logs = [oilLog('2026-08-15T12:00:00Z', 12000)]

    const forecast = buildRowForecast(engineOil(), logs, 12480, NOW)

    expect(forecast.kind).toBe('period')
    if (forecast.kind !== 'period') return
    expect(forecast.dueDate.toISOString()).toBe('2027-02-15T12:00:00.000Z')
    expect(forecast.remainingDays).toBe(62)
    expect(forecast.progress).toBeCloseTo(122 / 184, 5)
  })

  it('間隔を過ぎた項目は進み具合を1に留める', () => {
    const logs = [oilLog('2026-11-15T12:00:00Z', 8000)]

    expect(buildRowForecast(engineOil(), logs, 12480, NOW)).toEqual({
      kind: 'mileage',
      dueMileage: 11000,
      remainingMileage: -1480,
      progress: 1,
    })
  })

  it('記録がない項目は noRecord を返す', () => {
    expect(buildRowForecast(engineOil(), [], 12480, NOW)).toEqual({
      kind: 'noRecord',
    })
  })

  it('走行距離・期間ともに目安なしの項目は、記録があっても noInterval を返す', () => {
    const logs = [oilLog('2026-11-15T12:00:00Z', 10980)]
    const item = engineOil({
      recommendedMileageInterval: null,
      recommendedPeriodMonths: null,
    })

    expect(buildRowForecast(item, logs, 12480, NOW)).toEqual({
      kind: 'noInterval',
    })
  })

  it('通知オフの項目でも次の点検を求める', () => {
    const logs = [oilLog('2026-11-15T12:00:00Z', 10980)]

    expect(
      buildRowForecast(engineOil({ isEnabled: false }), logs, 12480, NOW).kind
    ).toBe('mileage')
  })
})

describe('buildMileageDraft', () => {
  it('編集中の間隔で、次の距離と残りを求める', () => {
    const logs = [oilLog('2026-11-15T12:00:00Z', 10980)]

    expect(buildMileageDraft(engineOil(), 5000, logs, 12480, NOW)).toEqual({
      lastMileage: 10980,
      currentMileage: 12480,
      dueMileage: 15980,
      remainingMileage: 3500,
    })
  })

  it('記録がなければ null を返す', () => {
    expect(buildMileageDraft(engineOil(), 5000, [], 12480, NOW)).toBeNull()
  })
})

describe('buildPeriodDraft', () => {
  it('編集中の間隔で、次の時期を月末に丸めて求める', () => {
    const logs = [oilLog('2026-08-31T12:00:00Z', 10980)]

    const draft = buildPeriodDraft(engineOil(), 6, logs, 12480, NOW)

    expect(draft?.dueDate.toISOString()).toBe('2027-02-28T12:00:00.000Z')
  })

  it('記録がなければ null を返す', () => {
    expect(buildPeriodDraft(engineOil(), 6, [], 12480, NOW)).toBeNull()
  })
})

describe('buildMileageRulerScale', () => {
  it('既定の2倍に1割の余白を足した長さで、前回・いま・次回の位置を返す', () => {
    const scale = buildMileageRulerScale(
      {
        lastMileage: 10980,
        currentMileage: 12480,
        dueMileage: 13980,
        remainingMileage: 1500,
      },
      3000
    )

    expect(scale.span).toBeCloseTo(6600, 5)
    expect(scale.minorUnit).toBe(500)
    expect(scale.majorUnit).toBe(2500)
    expect(scale.nowRatio).toBeCloseTo(1500 / 6600, 5)
    expect(scale.dueRatio).toBeCloseTo(3000 / 6600, 5)
  })

  it('編集中の間隔が既定の2倍より長ければ、それに合わせて伸ばす', () => {
    const scale = buildMileageRulerScale(
      {
        lastMileage: 0,
        currentMileage: 1000,
        dueMileage: 20000,
        remainingMileage: 19000,
      },
      3000
    )

    expect(scale.span).toBeCloseTo(22000, 5)
    expect(scale.minorUnit).toBe(1000)
    expect(scale.dueRatio).toBeCloseTo(20000 / 22000, 5)
  })

  it('前回から走った距離が最も長ければ、いまが収まるまで伸ばす', () => {
    const scale = buildMileageRulerScale(
      {
        lastMileage: 0,
        currentMileage: 9000,
        dueMileage: 3000,
        remainingMileage: -6000,
      },
      3000
    )

    expect(scale.span).toBeCloseTo(9900, 5)
    expect(scale.nowRatio).toBeCloseTo(9000 / 9900, 5)
  })
})

describe('表記', () => {
  it('残りの距離は「あと」、過ぎた距離は「超過」で表す', () => {
    expect(formatRemainingMileage(1500)).toBe('あと 1,500km')
    expect(formatRemainingMileage(0)).toBe('あと 0km')
    expect(formatRemainingMileage(-1480)).toBe('1,480km 超過')
  })

  it('残りの日数は60日未満なら日、それ以上は月で表す', () => {
    expect(formatRemainingDays(59)).toBe('あと 59日')
    expect(formatRemainingDays(335)).toBe('あと 11ヶ月')
    expect(formatRemainingDays(-10)).toBe('10日 超過')
    expect(formatRemainingDays(-90)).toBe('3ヶ月 超過')
  })

  it('次の時期は年月で表す', () => {
    expect(formatDueMonth(new Date('2027-03-15T12:00:00Z'))).toBe(
      '2027年3月ごろ'
    )
  })

  it('既定の間隔は「か」でつなぐ', () => {
    expect(formatDefaultInterval(3000, 6)).toBe('既定は 3,000km か 6ヶ月')
    expect(formatDefaultInterval(10000, null)).toBe('既定は 10,000km')
    expect(formatDefaultInterval(null, 24)).toBe('既定は 24ヶ月')
    expect(formatDefaultInterval(null, null)).toBe('既定は目安なし')
  })
})
