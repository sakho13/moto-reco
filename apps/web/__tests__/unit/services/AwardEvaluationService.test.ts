import { describe, expect, test } from 'vitest'
import {
  AWARD_DEFINITIONS,
  AwardEvaluationService,
  type AwardStatistics,
  getAwardDefinition,
} from '@repo/shared-domain'
import { createMyUserBikeId } from '@repo/shared-types'

const service = new AwardEvaluationService()

const bikeA = createMyUserBikeId('bike-a')
const bikeB = createMyUserBikeId('bike-b')

function buildStatistics(
  overrides: Partial<AwardStatistics['user']> = {},
  bikes: AwardStatistics['bikes'] = []
): AwardStatistics {
  return {
    user: {
      fuelCount: 0,
      touringCount: 0,
      touringMaxSpotCount: 0,
      touringDistanceKm: 0,
      bikeCount: 0,
      ...overrides,
    },
    bikes,
  }
}

describe('AWARD_DEFINITIONS', () => {
  test.each(AWARD_DEFINITIONS.map((d) => [d.category, d] as const))(
    '%s の段階は1始まりの連番で、しきい値は昇順',
    (_, definition) => {
      definition.tiers.forEach((tier, index) => {
        expect(tier.tier).toBe(index + 1)
        if (index > 0) {
          expect(tier.threshold).toBeGreaterThan(
            definition.tiers[index - 1]!.threshold
          )
        }
      })
    }
  )
})

describe('AwardEvaluationService', () => {
  describe('evaluate', () => {
    test('しきい値に届いた段階をすべて新しく獲得する', () => {
      const result = service.evaluate({
        statistics: buildStatistics({ fuelCount: 10 }),
        achievedKeys: [],
        categories: ['FUEL_COUNT'],
      })

      expect(result.map((r) => r.tier)).toEqual([1, 2, 3])
      expect(result[0]).toEqual({
        category: 'FUEL_COUNT',
        tier: 1,
        scope: 'USER',
        scopeKey: 'user',
        myUserBikeId: null,
      })
    })

    test('獲得済みの段階は返さない', () => {
      const result = service.evaluate({
        statistics: buildStatistics({ fuelCount: 10 }),
        achievedKeys: [
          { category: 'FUEL_COUNT', tier: 1, scopeKey: 'user' },
          { category: 'FUEL_COUNT', tier: 2, scopeKey: 'user' },
        ],
        categories: ['FUEL_COUNT'],
      })

      expect(result.map((r) => r.tier)).toEqual([3])
    })

    test('指定しなかった指標は判定しない', () => {
      const result = service.evaluate({
        statistics: buildStatistics({ fuelCount: 10, touringCount: 5 }),
        achievedKeys: [],
        categories: ['TOURING_COUNT'],
      })

      expect(new Set(result.map((r) => r.category))).toEqual(
        new Set(['TOURING_COUNT'])
      )
    })

    test('指標を省略するとすべての指標を判定する', () => {
      const result = service.evaluate({
        statistics: buildStatistics(
          {
            fuelCount: 1,
            touringCount: 1,
            touringMaxSpotCount: 1,
            touringDistanceKm: 100,
            bikeCount: 1,
          },
          [{ myUserBikeId: bikeA, isOwned: true, odometerKm: 1000 }]
        ),
        achievedKeys: [],
      })

      expect(result.map((r) => r.category)).toEqual([
        'FUEL_COUNT',
        'TOURING_COUNT',
        'TOURING_SPOT',
        'TOURING_DISTANCE',
        'BIKE_COUNT',
        'BIKE_ODOMETER',
      ])
    })

    test('愛車ごとのバッジは同じ段階でも愛車の台数分獲得する', () => {
      const result = service.evaluate({
        statistics: buildStatistics({}, [
          { myUserBikeId: bikeA, isOwned: true, odometerKm: 5000 },
          { myUserBikeId: bikeB, isOwned: true, odometerKm: 1000 },
        ]),
        achievedKeys: [{ category: 'BIKE_ODOMETER', tier: 1, scopeKey: bikeA }],
        categories: ['BIKE_ODOMETER'],
      })

      expect(
        result.map((r) => ({ tier: r.tier, scopeKey: r.scopeKey }))
      ).toEqual([
        { tier: 2, scopeKey: bikeA },
        { tier: 1, scopeKey: bikeB },
      ])
      expect(result.every((r) => r.scope === 'MY_BIKE')).toBe(true)
      expect(result[1]?.myUserBikeId).toBe(bikeB)
    })

    test('手放した愛車には新しいバッジを付けない', () => {
      const result = service.evaluate({
        statistics: buildStatistics({}, [
          { myUserBikeId: bikeA, isOwned: false, odometerKm: 50_000 },
        ]),
        achievedKeys: [],
        categories: ['BIKE_ODOMETER'],
      })

      expect(result).toEqual([])
    })

    test('しきい値ちょうどで獲得し、1足りなければ獲得しない', () => {
      const reached = service.evaluate({
        statistics: buildStatistics({ touringDistanceKm: 500 }),
        achievedKeys: [],
        categories: ['TOURING_DISTANCE'],
      })
      const notReached = service.evaluate({
        statistics: buildStatistics({ touringDistanceKm: 499 }),
        achievedKeys: [],
        categories: ['TOURING_DISTANCE'],
      })

      expect(reached.map((r) => r.tier)).toEqual([1, 2])
      expect(notReached.map((r) => r.tier)).toEqual([1])
    })
  })

  describe('寄り道（TOURING_SPOT）', () => {
    test('1回のツーリングで立ち寄ったスポットの数で段階を獲得する', () => {
      const result = service.evaluate({
        statistics: buildStatistics({ touringMaxSpotCount: 5 }),
        achievedKeys: [],
        categories: ['TOURING_SPOT'],
      })

      expect(result.map((r) => r.tier)).toEqual([1, 2, 3])
      expect(result.every((r) => r.scope === 'USER')).toBe(true)
    })

    test('立ち寄りが2か所なら「寄り道好き」はまだ獲得しない', () => {
      const result = service.evaluate({
        statistics: buildStatistics({ touringMaxSpotCount: 2 }),
        achievedKeys: [],
        categories: ['TOURING_SPOT'],
      })

      expect(result.map((r) => r.tier)).toEqual([1])
    })
  })

  describe('愛車の登録（BIKE_COUNT）', () => {
    test('はじめて愛車を登録すると「はじめての愛車」を獲得する', () => {
      const result = service.evaluate({
        statistics: buildStatistics({ bikeCount: 1 }),
        achievedKeys: [],
        categories: ['BIKE_COUNT'],
      })

      expect(result.map((r) => r.tier)).toEqual([1])
      expect(result.every((r) => r.scope === 'USER')).toBe(true)
    })

    test('3台目を登録すると、まだの段階をまとめて獲得する', () => {
      const result = service.evaluate({
        statistics: buildStatistics({ bikeCount: 3 }),
        achievedKeys: [{ category: 'BIKE_COUNT', tier: 1, scopeKey: 'user' }],
        categories: ['BIKE_COUNT'],
      })

      expect(result.map((r) => r.tier)).toEqual([2, 3])
    })
  })

  describe('calculateNextTier', () => {
    const fuel = getAwardDefinition('FUEL_COUNT')

    test('前の段階から次の段階までの進み具合と残りを返す', () => {
      // 段階2（5回）→ 段階3（10回）の途中
      const next = service.calculateNextTier(fuel, 8, [1, 2])

      expect(next).toEqual({
        tier: 3,
        threshold: 10,
        title: '給油の心得',
        remaining: 2,
        progressRate: 0.6,
      })
    })

    test('何も獲得していなければ最初の段階を目標にする', () => {
      const next = service.calculateNextTier(fuel, 0, [])

      expect(next?.tier).toBe(1)
      expect(next?.remaining).toBe(1)
      expect(next?.progressRate).toBe(0)
    })

    test('記録が減っても獲得済みの段階には戻らない', () => {
      const next = service.calculateNextTier(fuel, 0, [1, 2, 3])

      expect(next?.tier).toBe(4)
      expect(next?.remaining).toBe(30)
      expect(next?.progressRate).toBe(0)
    })

    test('すべて獲得済みなら null', () => {
      const allTiers = fuel.tiers.map((t) => t.tier)

      expect(service.calculateNextTier(fuel, 500, allTiers)).toBeNull()
    })
  })
})
