import { describe, expect, test } from 'vitest'
import {
  calculateDistanceMeters,
  calculateGeoBounds,
} from '@repo/shared-domain'

const tokyo = { latitude: 35.681236, longitude: 139.767125 }

describe('geoDistance', () => {
  test('同じ地点の距離は0', () => {
    expect(calculateDistanceMeters(tokyo, tokyo)).toBe(0)
  })

  test('東京駅から新大阪駅までは約400km', () => {
    const shinOsaka = { latitude: 34.733448, longitude: 135.500209 }
    const distance = calculateDistanceMeters(tokyo, shinOsaka)
    expect(distance).toBeGreaterThan(398_000)
    expect(distance).toBeLessThan(406_000)
  })

  test('範囲の東西南北の端は、中心から指定した半径の距離にある', () => {
    const bounds = calculateGeoBounds(tokyo, 3000)
    const north = { ...tokyo, latitude: bounds.maxLatitude }
    const east = { ...tokyo, longitude: bounds.maxLongitude }
    expect(calculateDistanceMeters(tokyo, north)).toBeCloseTo(3000, 0)
    // 経度の端は円の最も外側に合わせるため、真東より少しだけ広い
    expect(calculateDistanceMeters(tokyo, east)).toBeGreaterThanOrEqual(3000)
    expect(calculateDistanceMeters(tokyo, east)).toBeLessThan(3001)
  })

  test('極付近ではすべての経度を範囲にする', () => {
    const bounds = calculateGeoBounds({ latitude: 90, longitude: 0 }, 3000)
    expect(bounds.minLongitude).toBe(-180)
    expect(bounds.maxLongitude).toBe(180)
  })
})
