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
      bikeCount: 0,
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
        bikeCount: 0,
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
        bikeCount: 0,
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

  describe('getUnseenAwards', () => {
    test('記録の保存後の判定で取りこぼしたバッジを保存してから、未確認のバッジを取得する', async () => {
      repository.getUserStatistics.mockResolvedValue({
        fuelCount: 1,
        touringCount: 0,
        touringMaxSpotCount: 0,
        bikeCount: 0,
        touringDistanceKm: 0,
      })
      const callOrder: string[] = []
      repository.createAwards.mockImplementation(async (_, awards) => {
        callOrder.push('createAwards')
        return awards.length
      })
      repository.findUnseenAwards.mockImplementation(async () => {
        callOrder.push('findUnseenAwards')
        return [buildRecord({ category: 'FUEL_COUNT', tier: 1 })]
      })

      const { awards } = await createService(repository).getUnseenAwards(userId)

      expect(repository.createAwards).toHaveBeenCalledWith(userId, [
        expect.objectContaining({
          category: 'FUEL_COUNT',
          tier: 1,
          isRetroactive: false,
        }),
      ])
      expect(callOrder).toEqual(['createAwards', 'findUnseenAwards'])
      expect(awards.map((a) => a.title)).toEqual(['初給油'])
    })

    test('初回判定をしたときは、続けて判定し直さない', async () => {
      repository.findAwardsInitializedAt.mockResolvedValue(null)
      repository.getUserStatistics.mockResolvedValue({
        fuelCount: 1,
        touringCount: 0,
        touringMaxSpotCount: 0,
        bikeCount: 0,
        touringDistanceKm: 0,
      })

      await createService(repository).getUnseenAwards(userId)

      expect(repository.createAwards).toHaveBeenCalledTimes(1)
      expect(repository.createAwards).toHaveBeenCalledWith(userId, [
        expect.objectContaining({
          category: 'FUEL_COUNT',
          isRetroactive: true,
        }),
      ])
    })

    test('獲得した順に並べ、同時に獲得したものは定義の並び・段階の順にする', async () => {
      const recordedAt = new Date('2026-12-10T00:00:00Z')
      const bikeAward = {
        scope: 'MY_BIKE' as const,
        scopeKey: bikeId,
        myUserBikeId: bikeId,
        achievedAt: recordedAt,
      }
      repository.findBikes.mockResolvedValue([ownedBike])
      repository.findUnseenAwards.mockResolvedValue([
        buildRecord({
          id: createUserAwardId('odometer-2'),
          category: 'BIKE_ODOMETER',
          tier: 2,
          ...bikeAward,
        }),
        buildRecord({
          id: createUserAwardId('odometer-1'),
          category: 'BIKE_ODOMETER',
          tier: 1,
          ...bikeAward,
        }),
        buildRecord({
          id: createUserAwardId('bike-count-1'),
          category: 'BIKE_COUNT',
          achievedAt: recordedAt,
        }),
        buildRecord({
          id: createUserAwardId('fuel-1'),
          achievedAt: new Date('2026-12-09T00:00:00Z'),
        }),
      ])

      const { awards } = await createService(repository).getUnseenAwards(userId)

      expect(awards.map((a) => a.title)).toEqual([
        '初給油',
        'はじめての愛車',
        '慣らし完了',
        '五千キロ',
      ])
    })

    test('獲得したバッジのすぐ上の段階と、今の値を返す', async () => {
      repository.getUserStatistics.mockResolvedValue({
        fuelCount: 3,
        touringCount: 0,
        touringMaxSpotCount: 0,
        bikeCount: 1,
        touringDistanceKm: 0,
      })
      repository.findBikes.mockResolvedValue([ownedBike])
      repository.findUnseenAwards.mockResolvedValue([
        buildRecord({ id: createUserAwardId('fuel-1') }),
        buildRecord({
          id: createUserAwardId('odometer-1'),
          category: 'BIKE_ODOMETER',
          scope: 'MY_BIKE',
          scopeKey: bikeId,
          myUserBikeId: bikeId,
        }),
      ])

      const { awards } = await createService(repository).getUnseenAwards(userId)

      expect(awards[0]).toMatchObject({
        title: '初給油',
        currentValue: 3,
        nextTier: {
          tier: 2,
          title: '給油の手習い',
          threshold: 5,
          remaining: 2,
          progressRate: 0.5,
        },
      })
      expect(awards[1]).toMatchObject({
        title: '慣らし完了',
        currentValue: 1200,
        nextTier: { tier: 2, title: '五千キロ', remaining: 3800 },
      })
    })

    test('すぐ上の段階も条件を満たしているとき・愛車の登録・手放した愛車では次の段階を返さない', async () => {
      repository.getUserStatistics.mockResolvedValue({
        fuelCount: 6,
        touringCount: 0,
        touringMaxSpotCount: 0,
        bikeCount: 1,
        touringDistanceKm: 0,
      })
      repository.findBikes.mockResolvedValue([{ ...ownedBike, isOwned: false }])
      repository.findUnseenAwards.mockResolvedValue([
        buildRecord({ id: createUserAwardId('fuel-1') }),
        buildRecord({
          id: createUserAwardId('bike-count-1'),
          category: 'BIKE_COUNT',
        }),
        buildRecord({
          id: createUserAwardId('odometer-1'),
          category: 'BIKE_ODOMETER',
          scope: 'MY_BIKE',
          scopeKey: bikeId,
          myUserBikeId: bikeId,
        }),
      ])

      const { awards } = await createService(repository).getUnseenAwards(userId)

      expect(awards.map((a) => [a.title, a.currentValue, a.nextTier])).toEqual([
        ['初給油', 6, null],
        ['はじめての愛車', 1, null],
        ['慣らし完了', null, null],
      ])
    })

    test('最上段を獲得したときは次の段階を返さない', async () => {
      repository.getUserStatistics.mockResolvedValue({
        fuelCount: 250,
        touringCount: 0,
        touringMaxSpotCount: 0,
        bikeCount: 1,
        touringDistanceKm: 0,
      })
      repository.findUnseenAwards.mockResolvedValue([
        buildRecord({ id: createUserAwardId('fuel-7'), tier: 7 }),
      ])

      const { awards } = await createService(repository).getUnseenAwards(userId)

      expect(awards[0]).toMatchObject({
        title: '給油の大御所',
        tier: 7,
        totalTierCount: 7,
        nextTier: null,
      })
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
        bikeCount: 1,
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
        buildRecord({
          id: createUserAwardId('award-3'),
          category: 'BIKE_COUNT',
        }),
      ])

      const book = await createService(repository).getAwardBook(userId)

      expect(book.nextGoal).toMatchObject({
        category: 'FUEL_COUNT',
        tier: 2,
        remaining: 1,
        progressRate: 0.75,
      })
      expect(book.achievedCount).toBe(3)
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
      // もう獲得できない段階は見せない。格を決めるため段階の数はそのまま
      expect(book.bikeAwards[0]?.categories).toHaveLength(1)
      expect(
        book.bikeAwards[0]?.categories[0]?.tiers.map((t) => t.tier)
      ).toEqual([1])
      expect(book.bikeAwards[0]?.categories[0]).toMatchObject({
        achievedTierCount: 1,
        totalTierCount: 6,
      })
      const userTotal = book.userAwards.reduce(
        (sum, p) => sum + p.totalTierCount,
        0
      )
      expect(book.totalCount).toBe(userTotal + 1)
    })

    test('愛車がまだないときは「はじめての愛車」を次の目標にする', async () => {
      const book = await createService(repository).getAwardBook(userId)

      expect(book.nextGoal).toMatchObject({
        category: 'BIKE_COUNT',
        tier: 1,
        title: 'はじめての愛車',
        remaining: 1,
      })
    })

    test('愛車の登録は二段から次の目標に選ばない', async () => {
      // 愛車の登録: 三段（3台）済み → 四段（5台）まで 1/2 → 0.5。ほかの指標は 0
      repository.getUserStatistics.mockResolvedValue({
        fuelCount: 0,
        touringCount: 0,
        touringMaxSpotCount: 0,
        bikeCount: 4,
        touringDistanceKm: 0,
      })
      repository.findAwardsByUserId.mockResolvedValue(
        [1, 2, 3].map((tier) =>
          buildRecord({
            id: createUserAwardId(`award-${tier}`),
            category: 'BIKE_COUNT',
            tier,
          })
        )
      )

      const book = await createService(repository).getAwardBook(userId)

      expect(book.nextGoal?.category).not.toBe('BIKE_COUNT')
      expect(book.nextGoal).toMatchObject({ category: 'FUEL_COUNT', tier: 1 })
    })

    test('バッジのない手放した愛車は表示しない', async () => {
      repository.findBikes.mockResolvedValue([{ ...ownedBike, isOwned: false }])

      const book = await createService(repository).getAwardBook(userId)

      expect(book.bikeAwards).toEqual([])
    })
  })

  describe('getShareCard', () => {
    const odometerAward = buildRecord({
      id: createUserAwardId('award-odo'),
      category: 'BIKE_ODOMETER',
      tier: 1,
      scope: 'MY_BIKE',
      scopeKey: bikeId,
      myUserBikeId: bikeId,
      bikeNameSnapshot: '獲得したときの名前',
    })

    test('獲得したバッジの格・名前・ライダーと愛車の名前を返す', async () => {
      repository.findAwardsByUserId.mockResolvedValue([odometerAward])

      const card = await createService(repository).getShareCard(
        userId,
        createUserAwardId('award-odo'),
        'ハルカ',
        true
      )

      expect(card).toEqual({
        category: 'BIKE_ODOMETER',
        tier: 1,
        totalTierCount: expect.any(Number),
        grade: 'BRONZE',
        gradeLabel: 'ブロンズ',
        categoryName: '愛車総走行距離',
        title: '慣らし完了',
        description: '愛車のオドメーターが1,000kmに届いた',
        riderName: 'ハルカ',
        bikeName: '獲得したときの名前',
        achievedAt: odometerAward.achievedAt,
      })
      // 獲得したときの名前があれば、今の愛車の名前は読まない
      expect(repository.findBikes).not.toHaveBeenCalled()
    })

    test('獲得したときの名前が残っていなければ、今の愛車の名前で補う', async () => {
      repository.findAwardsByUserId.mockResolvedValue([
        { ...odometerAward, bikeNameSnapshot: null },
      ])
      repository.findBikes.mockResolvedValue([ownedBike])

      const card = await createService(repository).getShareCard(
        userId,
        createUserAwardId('award-odo'),
        null,
        true
      )

      expect(card?.bikeName).toBe('相棒')
      expect(card?.riderName).toBeNull()
    })

    test('愛車の名前を入れないときは null にする', async () => {
      repository.findAwardsByUserId.mockResolvedValue([odometerAward])

      const card = await createService(repository).getShareCard(
        userId,
        createUserAwardId('award-odo'),
        'ハルカ',
        false
      )

      expect(card?.bikeName).toBeNull()
    })

    test('ライダーのバッジには、指定があっても愛車の名前を入れない', async () => {
      repository.findAwardsByUserId.mockResolvedValue([buildRecord({})])

      const card = await createService(repository).getShareCard(
        userId,
        createUserAwardId('award-1'),
        'ハルカ',
        true
      )

      expect(card?.bikeName).toBeNull()
      expect(card?.title).toBe('初給油')
    })

    test('本人のバッジにないIDなら null を返す', async () => {
      repository.findAwardsByUserId.mockResolvedValue([buildRecord({})])

      const card = await createService(repository).getShareCard(
        userId,
        createUserAwardId('someone-else'),
        'ハルカ',
        true
      )

      expect(card).toBeNull()
    })
  })
})
