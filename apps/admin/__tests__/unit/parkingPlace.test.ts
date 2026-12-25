import { describe, expect, test } from 'vitest'
import { getParkingPlaceStatus, parseCoordinates } from '@/lib/parkingPlace'

describe('parseCoordinates()', () => {
  test.each([
    ['35.681236, 139.767125', 35.681236, 139.767125],
    ['(35.681236, 139.767125)', 35.681236, 139.767125],
    [' -33.86 151.2 ', -33.86, 151.2],
    ['35,139', 35, 139],
  ])('「%s」を緯度と経度にする', (text, latitude, longitude) => {
    expect(parseCoordinates(text)).toEqual({ latitude, longitude })
  })

  test.each(['35.681236', '東京駅', '139.767125, 35.681236', '35, 181', ''])(
    '「%s」は座標として扱わない',
    (text) => {
      expect(parseCoordinates(text)).toBeNull()
    }
  )
})

describe('getParkingPlaceStatus()', () => {
  test('削除済みは、非表示よりも優先する', () => {
    const deletedAt = new Date()
    expect(getParkingPlaceStatus({ isHidden: false, deletedAt: null })).toBe(
      'VISIBLE'
    )
    expect(getParkingPlaceStatus({ isHidden: true, deletedAt: null })).toBe(
      'HIDDEN'
    )
    expect(getParkingPlaceStatus({ isHidden: true, deletedAt })).toBe('DELETED')
  })
})
