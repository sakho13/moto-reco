import { describe, expect, test } from 'vitest'
import {
  getGuideTourProgress,
  getGuideTourStepIds,
  isGuideTourCompleted,
  isUnusedFeature,
} from '@/lib/guideTour/guideTourProgress'

const bike = (
  counts: Partial<{
    fuelLogCount: number
    touringCount: number
    maintenanceLogCount: number
  }> = {}
) => ({
  fuelLogCount: 0,
  touringCount: 0,
  maintenanceLogCount: 0,
  ...counts,
})

describe('getGuideTourProgress', () => {
  test('バイクがないときは、どの機能も未使用になる', () => {
    expect(getGuideTourProgress([])).toEqual({
      hasBike: false,
      usedFeatures: { fuel: false, touring: false, maintenance: false },
    })
  })

  test('全バイクの合計で、機能を使ったかを判定する', () => {
    const progress = getGuideTourProgress([
      bike({ fuelLogCount: 2 }),
      bike({ maintenanceLogCount: 1 }),
    ])

    expect(progress).toEqual({
      hasBike: true,
      usedFeatures: { fuel: true, touring: false, maintenance: true },
    })
  })
})

describe('isUnusedFeature', () => {
  test('バイクがないときは印を出さない', () => {
    const progress = getGuideTourProgress([])
    expect(isUnusedFeature(progress, 'fuel')).toBe(false)
  })

  test('バイクがあり、記録がない機能だけ印を出す', () => {
    const progress = getGuideTourProgress([bike({ fuelLogCount: 1 })])
    expect(isUnusedFeature(progress, 'fuel')).toBe(false)
    expect(isUnusedFeature(progress, 'touring')).toBe(true)
    expect(isUnusedFeature(progress, 'maintenance')).toBe(true)
  })
})

describe('isGuideTourCompleted', () => {
  test('3つの機能をすべて使ったら完了になる', () => {
    const progress = getGuideTourProgress([
      bike({ fuelLogCount: 1, touringCount: 1 }),
      bike({ maintenanceLogCount: 1 }),
    ])
    expect(isGuideTourCompleted(progress)).toBe(true)
  })

  test('1つでも未使用なら完了にならない', () => {
    const progress = getGuideTourProgress([
      bike({ fuelLogCount: 1, touringCount: 1 }),
    ])
    expect(isGuideTourCompleted(progress)).toBe(false)
  })
})

describe('getGuideTourStepIds', () => {
  test('バイクがないときは、バイク登録のステップだけを返す', () => {
    const progress = getGuideTourProgress([])
    expect(getGuideTourStepIds(progress, 'pending')).toEqual(['register-bike'])
    expect(getGuideTourStepIds(progress, 'replay')).toEqual(['register-bike'])
  })

  test('未使用の機能だけを、給油・ツーリング・整備の順に返す', () => {
    const progress = getGuideTourProgress([bike({ touringCount: 1 })])
    expect(getGuideTourStepIds(progress, 'pending')).toEqual([
      'fuel',
      'maintenance',
    ])
  })

  test('すべて使ったら、未使用の機能のステップはない', () => {
    const progress = getGuideTourProgress([
      bike({ fuelLogCount: 1, touringCount: 1, maintenanceLogCount: 1 }),
    ])
    expect(getGuideTourStepIds(progress, 'pending')).toEqual([])
  })

  test('もう一度見るときは、使った機能も含めて3つとも返す', () => {
    const progress = getGuideTourProgress([
      bike({ fuelLogCount: 1, touringCount: 1, maintenanceLogCount: 1 }),
    ])
    expect(getGuideTourStepIds(progress, 'replay')).toEqual([
      'fuel',
      'touring',
      'maintenance',
    ])
  })
})
