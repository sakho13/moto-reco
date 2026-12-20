import { describe, expect, test } from 'vitest'
import {
  MaintenanceItemResolutionService,
  MaintenanceSettingEntity,
} from '@repo/shared-domain'
import {
  createMyUserBikeId,
  MAINTENANCE_ITEMS_MASTER,
  type MaintenanceType,
} from '@repo/shared-types'

const myUserBikeId = createMyUserBikeId('bike-1')

const buildSetting = (
  type: MaintenanceType,
  overrides: Partial<{
    recommendedMileageInterval: number | null
    recommendedPeriodMonths: number | null
    isEnabled: boolean
  }> = {}
) =>
  new MaintenanceSettingEntity({
    myUserBikeId,
    type,
    recommendedMileageInterval: 5000,
    recommendedPeriodMonths: 12,
    isEnabled: true,
    ...overrides,
  })

describe('MaintenanceItemResolutionService', () => {
  const service = new MaintenanceItemResolutionService()

  test('設定がない場合は既定値のままで、カスタマイズされていない', () => {
    const items = service.resolve(MAINTENANCE_ITEMS_MASTER, [])

    for (const [index, item] of items.entries()) {
      const definition = MAINTENANCE_ITEMS_MASTER[index]!
      expect(item.recommendedMileageInterval).toBe(
        definition.recommendedMileageInterval
      )
      expect(item.recommendedPeriodMonths).toBe(
        definition.recommendedPeriodMonths
      )
      expect(item.defaultRecommendedMileageInterval).toBe(
        definition.recommendedMileageInterval
      )
      expect(item.defaultRecommendedPeriodMonths).toBe(
        definition.recommendedPeriodMonths
      )
      expect(item.isEnabled).toBe(true)
      expect(item.isCustomized).toBe(false)
    }
  })

  test('設定がある項目は点検間隔を置き換え、既定値を保持する', () => {
    const items = service.resolve(MAINTENANCE_ITEMS_MASTER, [
      buildSetting('ENGINE_OIL'),
    ])
    const engineOil = items.find((i) => i.type === 'ENGINE_OIL')!

    expect(engineOil.recommendedMileageInterval).toBe(5000)
    expect(engineOil.recommendedPeriodMonths).toBe(12)
    expect(engineOil.defaultRecommendedMileageInterval).toBe(3000)
    expect(engineOil.defaultRecommendedPeriodMonths).toBe(6)
    expect(engineOil.isCustomized).toBe(true)

    const others = items.filter((i) => i.type !== 'ENGINE_OIL')
    expect(others.every((i) => !i.isCustomized)).toBe(true)
  })

  test('設定の null は既定値を引き継がず、目安なしになる', () => {
    const items = service.resolve(MAINTENANCE_ITEMS_MASTER, [
      buildSetting('ENGINE_OIL', {
        recommendedMileageInterval: null,
        recommendedPeriodMonths: null,
      }),
    ])
    const engineOil = items.find((i) => i.type === 'ENGINE_OIL')!

    expect(engineOil.recommendedMileageInterval).toBeNull()
    expect(engineOil.recommendedPeriodMonths).toBeNull()
    expect(engineOil.defaultRecommendedMileageInterval).toBe(3000)
  })

  test('通知オフの設定は isEnabled が false になる', () => {
    const items = service.resolve(MAINTENANCE_ITEMS_MASTER, [
      buildSetting('ENGINE_OIL', { isEnabled: false }),
    ])

    expect(items.find((i) => i.type === 'ENGINE_OIL')!.isEnabled).toBe(false)
    expect(items.filter((i) => i.isEnabled)).toHaveLength(
      MAINTENANCE_ITEMS_MASTER.length - 1
    )
  })

  test('設定があっても件数と並び順は定義のまま変わらない', () => {
    const items = service.resolve(MAINTENANCE_ITEMS_MASTER, [
      buildSetting('DRIVE_CHAIN', { isEnabled: false }),
      buildSetting('ENGINE_OIL'),
    ])

    expect(items.map((i) => i.type)).toEqual(
      MAINTENANCE_ITEMS_MASTER.map((d) => d.type)
    )
  })
})
