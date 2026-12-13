import { describe, expect, test } from 'vitest'
import { ApiV1Error, MaintenanceSettingEntity } from '@repo/shared-domain'
import { createMyUserBikeId } from '@repo/shared-types'

const build = (
  recommendedMileageInterval: number | null,
  recommendedPeriodMonths: number | null
) =>
  new MaintenanceSettingEntity({
    myUserBikeId: createMyUserBikeId('bike-1'),
    type: 'ENGINE_OIL',
    recommendedMileageInterval,
    recommendedPeriodMonths,
    isEnabled: true,
  })

describe('MaintenanceSettingEntity', () => {
  test('正の整数と null を受け付ける', () => {
    const entity = build(3000, null)

    expect(entity.recommendedMileageInterval).toBe(3000)
    expect(entity.recommendedPeriodMonths).toBeNull()
    expect(entity.type).toBe('ENGINE_OIL')
    expect(entity.isEnabled).toBe(true)
  })

  test.each([0, -1, 1.5])(
    '走行距離の点検間隔が %s の場合は例外を投げる',
    (value) => {
      expect(() => build(value, null)).toThrow(ApiV1Error)
    }
  )

  test.each([0, -1, 1.5])(
    '期間の点検間隔が %s の場合は例外を投げる',
    (value) => {
      expect(() => build(null, value)).toThrow(ApiV1Error)
    }
  )
})
