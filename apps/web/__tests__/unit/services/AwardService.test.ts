import { beforeEach, describe, expect, test, vi } from 'vitest'
import type {
  AwardBikeSummary,
  IAwardRepository,
  UserAwardRecord,
} from '@repo/shared-domain'
import {
  createMyUserBikeId,
  createUserAwardId,
  createUserId,
} from '@repo/shared-types'
import { AwardService } from '@/lib/api/server/services/AwardService'

const userId = createUserId('user-1')
const bikeId = createMyUserBikeId('bike-1')

type MockedAwardRepository = {
  [K in keyof IAwardRepository]: ReturnType<typeof vi.fn>
}

function createRepository(): MockedAwardRepository {
  return {
    findAwardsByUserId: vi.fn().mockResolvedValue([]),
    findUnseenAwards: vi.fn().mockResolvedValue([]),
    createAwards: vi
      .fn()
      .mockImplementation(async (_, awards) => awards.length),
    markAsSeen: vi.fn().mockResolvedValue(0),
    getUserStatistics: vi.fn().mockResolvedValue({
      fuelCount: 0,
      touringCount: 0,
      touringMaxSpotCount: 0,
      touringDistanceKm: 0,
    }),
    findBikes: vi.fn().mockResolvedValue([]),
    findAwardsInitializedAt: vi
      .fn()
      .mockResolvedValue(new Date('2026-12-01T00:00:00Z')),
    saveAwardsInitializedAt: vi.fn().mockResolvedValue(undefined),
  }
}

function createService(repository: MockedAwardRepository): AwardService {
  return new AwardService(repository as unknown as IAwardRepository)
}

const ownedBike: AwardBikeSummary = {
  myUserBikeId: bikeId,
  bikeName: '相棒',
  isOwned: true,
  odometerKm: 1200,
}

function buildRecord(overrides: Partial<UserAwardRecord>): UserAwardRecord {
  return {
    id: createUserAwardId('award-1'),
    userId,
    category: 'FUEL_COUNT',
    tier: 1,
    scope: 'USER',
    scopeKey: 'user',
    myUserBikeId: null,
    bikeNameSnapshot: null,
    achievedAt: new Date('2026-12-10T00:00:00Z'),
    seenAt: null,
    isRetroactive: false,
    ...overrides,
  }
}

describe('AwardService', () => {
  let repository: MockedAwardRepository

  beforeEach(() => {
    repository = createRepository()
  })

  describe('evaluateAfterRecord', () => {
    test('初回判定前は、すべての指標を isRetroactive 付きで保存して判定済みにする', async () => {
      repository.findAwardsInitializedAt.mockResolvedValue(null)
      repository.getUserStatistics.mockResolvedValue({
        fuelCount: 1,
        touringCount: 0,
        touringMaxSpotCount: 0,
        touringDistanceKm: 0,
      })
      repository.findBikes.mockResolvedValue([ownedBike])

      const count = await createService(repository).evaluateAfterRecord(
        userId,
        ['FUEL_COUNT']
      )

      expect(count).toBe(2)
      const saved = repository.createAwards.mock.calls[0]![1]
      expect(saved).toHaveLength(2)
      expect(
        saved.every((a: { isRetroactive: boolean }) => a.isRetroactive)
      ).toBe(true)
      expect(repository.saveAwardsInitializedAt).toHaveBeenCalledOnce()
    })

    test('初回判定後は指定した指標だけを判定し、愛車名を残す', async () => {
      repository.getUserStatistics.mockResolvedValue({
        fuelCount: 1,
        touringCount: 0,
        touringMaxSpotCount: 0,
        touringDistanceKm: 0,
      })
      repository.findBikes.mockResolvedValue([ownedBike])

      await createService(repository).evaluateAfterRecord(userId, [
        'BIKE_ODOMETER',
      ])

      const saved = repository.createAwards.mock.calls[0]![1]
      expect(saved).toEqual([
        expect.objectContaining({
          category: 'BIKE_ODOMETER',
          tier: 1,
          scope: 'MY_BIKE',
          scopeKey: bikeId,
          myUserBikeId: bikeId,
          bikeNameSnapshot: '相棒',
          isRetroactive: false,
        }),
      ])
      expect(repository.saveAwardsInitializedAt).not.toHaveBeenCalled()
    })

    test('新しく獲得したものがなければ保存しない', async () => {
      await createService(repository).evaluateAfterRecord(userId, [
        'FUEL_COUNT',
      ])

      expect(repository.createAwards).not.toHaveBeenCalled()
    })
  })

  describe('getAwardBook', () => {
    test('いちばん進んでいる目標を次の目標にする', async () => {
      // 給油: 段階1（1回）済み → 段階2（5回）まで 4/4 中 3 → 0.75
      // オドメーター: 段階1（1,000km）済み → 段階2（5,000km）まで 200/4000 → 0.05
      repository.getUserStatistics.mockResolvedValue({
        fuelCount: 4,
        touringCount: 0,
        touringMaxSpotCount: 0,
        touringDistanceKm: 0,
      })
      repository.findBikes.mockResolvedValue([ownedBike])
      repository.findAwardsByUserId.mockResolvedValue([
        buildRecord({}),
        buildRecord({
          id: createUserAwardId('award-2'),
          category: 'BIKE_ODOMETER',
          scope: 'MY_BIKE',
          scopeKey: bikeId,
          myUserBikeId: bikeId,
        }),
      ])

      const book = await createService(repository).getAwardBook(userId)

      expect(book.nextGoal).toMatchObject({
        category: 'FUEL_COUNT',
        tier: 2,
        remaining: 1,
        progressRate: 0.75,
      })
      expect(book.achievedCount).toBe(2)
    })

    test('手放した愛車は獲得済みのバッジだけを数え、今の値は見せない', async () => {
      const releasedBike: AwardBikeSummary = {
        ...ownedBike,
        isOwned: false,
        odometerKm: 80_000,
      }
      repository.findBikes.mockResolvedValue([releasedBike])
      repository.findAwardsByUserId.mockResolvedValue([
        buildRecord({
          category: 'BIKE_ODOMETER',
          scope: 'MY_BIKE',
          scopeKey: bikeId,
          myUserBikeId: bikeId,
        }),
      ])

      const book = await createService(repository).getAwardBook(userId)

      expect(book.bikeAwards[0]).toMatchObject({
        status: 'RELEASED',
        bikeName: '相棒',
      })
      expect(book.bikeAwards[0]?.categories[0]?.currentValue).toBeNull()
      expect(book.bikeAwards[0]?.categories[0]?.nextTier).toBeNull()
      const userTotal = book.userAwards.reduce(
        (sum, p) => sum + p.totalTierCount,
        0
      )
      expect(book.totalCount).toBe(userTotal + 1)
    })

    test('バッジのない手放した愛車は表示しない', async () => {
      repository.findBikes.mockResolvedValue([{ ...ownedBike, isOwned: false }])

      const book = await createService(repository).getAwardBook(userId)

      expect(book.bikeAwards).toEqual([])
    })
  })
})
