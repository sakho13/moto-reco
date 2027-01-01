import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { prisma } from '@repo/database'
import type {
  ApiResponseAwardBook,
  ApiResponseUnlockedAward,
} from '@repo/shared-types'
import { app } from '@/lib/api/server/app'
import type { AwardShareCard } from '@/lib/api/server/services/AwardService'
import {
  createGuestUser,
  createTestUser,
  testAuthRequired,
} from '../../helpers/authHelper'
import { createTestUserBike, getTestBikeId } from '../../helpers/bikeHelper'
import { createTestFuelLog } from '../../helpers/fuelLogHelper'
import { createTestSpot, createTestTouring } from '../../helpers/touringHelper'

/**
 * 共有画像の描画はフォントを外から取り寄せるため、テストでは描かずに渡された内容を確かめる
 */
const { renderAwardShareImageMock } = vi.hoisted(() => ({
  renderAwardShareImageMock: vi.fn(
    async () =>
      new Response(new Uint8Array([0x89, 0x50, 0x4e, 0x47]), {
        headers: { 'Content-Type': 'image/png' },
      })
  ),
}))
vi.mock('@/lib/api/server/awardShare/renderAwardShareImage', () => ({
  renderAwardShareImage: renderAwardShareImageMock,
}))

beforeEach(() => {
  renderAwardShareImageMock.mockClear()
})

afterEach(() => {
  vi.restoreAllMocks()
})

type TestUser = Awaited<ReturnType<typeof createTestUser>>

async function getAwardBook(
  user: TestUser,
  query = ''
): Promise<ApiResponseAwardBook> {
  const res = await app.request(`/api/v1/awards${query}`, {
    headers: { Authorization: `Bearer ${user.token}` },
  })
  expect(res.status).toBe(200)
  const json = await res.json()
  return json.data
}

async function getUnseenAwards(
  user: TestUser
): Promise<ApiResponseUnlockedAward[]> {
  const res = await app.request('/api/v1/awards/unseen', {
    headers: { Authorization: `Bearer ${user.token}` },
  })
  expect(res.status).toBe(200)
  const json = await res.json()
  return json.data.awards
}

async function markAsSeen(user: TestUser, userAwardIds: string[]) {
  return app.request('/api/v1/awards/seen', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${user.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ userAwardIds }),
  })
}

/**
 * シードの車種で愛車を登録する
 */
async function registerBike(
  user: TestUser,
  options?: { nickname?: string; totalMileage?: number }
) {
  const bikeId = await getTestBikeId()
  return createTestUserBike(user.token, { bikeId, ...options })
}

/**
 * 初回判定を済ませたテストユーザーを作る（Web で開いた直後の状態）
 */
async function createInitializedUser(): Promise<TestUser> {
  const user = await createTestUser()
  expect(await getUnseenAwards(user)).toEqual([])
  return user
}

describe('Awards API Endpoints', () => {
  describe('認証', () => {
    test('GET /api/v1/awards は認証が必要', async () => {
      await testAuthRequired('/api/v1/awards', 'GET')
    })

    test('GET /api/v1/awards/unseen は認証が必要', async () => {
      await testAuthRequired('/api/v1/awards/unseen', 'GET')
    })

    test('POST /api/v1/awards/seen は認証が必要', async () => {
      await testAuthRequired('/api/v1/awards/seen', 'POST')
    })

    test('GET /api/v1/awards/:userAwardId/share-image は認証が必要', async () => {
      await testAuthRequired('/api/v1/awards/award-1/share-image', 'GET')
    })
  })

  describe('ゲスト', () => {
    test('愛車の登録と給油の記録はできるが、バッジは獲得しない', async () => {
      const guest = await createGuestUser()
      const { myUserBikeId } = await createTestUserBike(guest.token, {
        bikeId: await getTestBikeId(),
        totalMileage: 1200,
      })
      await createTestFuelLog(guest.token, myUserBikeId, {
        refueledAt: '2026-12-01T10:00:00Z',
        mileage: 1300,
        amount: 5,
        totalPrice: 900,
      })

      expect(
        await prisma.tUserMyBikeFuelLog.count({
          where: { userMyBikeId: myUserBikeId },
        })
      ).toBe(1)
      expect(
        await prisma.tUserAward.count({ where: { userId: guest.userId } })
      ).toBe(0)
      const user = await prisma.mUser.findUniqueOrThrow({
        where: { id: guest.userId },
      })
      expect(user.awardsInitializedAt).toBeNull()
    })

    test.each([
      ['GET', '/api/v1/awards', undefined],
      ['GET', '/api/v1/awards/unseen', undefined],
      ['POST', '/api/v1/awards/seen', { userAwardIds: ['award-1'] }],
    ])('%s %s は 403 を返す', async (method, path, body) => {
      const guest = await createGuestUser()
      const res = await app.request(path, {
        method,
        headers: {
          Authorization: `Bearer ${guest.token}`,
          'Content-Type': 'application/json',
        },
        body: body ? JSON.stringify(body) : undefined,
      })

      expect(res.status).toBe(403)
      expect(await res.json()).toMatchObject({
        errorCode: 'FORBIDDEN',
        message: 'バッジは本登録すると獲得できます',
      })
    })
  })

  describe('記録したときの獲得', () => {
    test('はじめての給油で「初給油」を獲得し、未確認として返る', async () => {
      const user = await createInitializedUser()
      const { myUserBikeId } = await registerBike(user)

      await createTestFuelLog(user.token, myUserBikeId, {
        refueledAt: '2026-12-01T10:00:00Z',
        mileage: 100,
        amount: 5,
        totalPrice: 900,
      })

      // 愛車の登録で付いた「はじめての愛車」の後に並ぶ
      const unseen = await getUnseenAwards(user)
      expect(unseen.map((a) => a.category)).toEqual([
        'BIKE_COUNT',
        'FUEL_COUNT',
      ])
      expect(unseen[1]).toMatchObject({
        category: 'FUEL_COUNT',
        scope: 'USER',
        tier: 1,
        title: '初給油',
        isRetroactive: false,
        myUserBikeId: null,
        bikeName: null,
        // 獲得演出で見せる次の段階
        currentValue: 1,
        nextTier: {
          tier: 2,
          title: '給油の手習い',
          threshold: 5,
          remaining: 4,
        },
      })
      // 愛車の登録は、バイクの買い足しを勧めないよう次の段階を返さない
      expect(unseen[0]).toMatchObject({ currentValue: 1, nextTier: null })
    })

    test('愛車を登録すると台数のバッジを獲得し、手放した愛車も台数に数える', async () => {
      const user = await createInitializedUser()
      const first = await registerBike(user)

      const unseenFirst = await getUnseenAwards(user)
      expect(unseenFirst).toHaveLength(1)
      expect(unseenFirst[0]).toMatchObject({
        category: 'BIKE_COUNT',
        scope: 'USER',
        tier: 1,
        title: 'はじめての愛車',
        isRetroactive: false,
        bikeName: null,
      })

      await prisma.tUserMyBike.update({
        where: { id: first.myUserBikeId },
        data: { ownStatus: 'SOLD', soldAt: new Date('2026-12-01T00:00:00Z') },
      })
      await registerBike(user)

      const unseenBikeCount = (await getUnseenAwards(user)).filter(
        (a) => a.category === 'BIKE_COUNT'
      )
      expect(unseenBikeCount.map((a) => a.title)).toEqual([
        'はじめての愛車',
        '二台目の愛車',
      ])

      const book = await getAwardBook(user)
      const bikeCount = book.userAwards.find((p) => p.category === 'BIKE_COUNT')
      expect(bikeCount?.currentValue).toBe(2)
      expect(bikeCount?.achievedTierCount).toBe(2)
      expect(bikeCount?.nextTier).toMatchObject({
        tier: 3,
        threshold: 3,
        remaining: 1,
      })
    })

    test('ツーリングの完了で回数と距離のバッジを獲得する', async () => {
      const user = await createInitializedUser()
      const { myUserBikeId } = await registerBike(user)

      await createTestTouring(user.token, myUserBikeId, {
        title: '箱根',
        startDate: '2026-12-01T08:00:00Z',
        endDate: '2026-12-01T18:00:00Z',
        startMileage: 1000,
        endMileage: 1150,
      })

      const book = await getAwardBook(user)
      const count = book.userAwards.find((p) => p.category === 'TOURING_COUNT')
      const distance = book.userAwards.find(
        (p) => p.category === 'TOURING_DISTANCE'
      )
      expect(count?.currentValue).toBe(1)
      expect(count?.achievedTierCount).toBe(1)
      expect(distance?.currentValue).toBe(150)
      expect(distance?.achievedTierCount).toBe(1)
      expect(distance?.nextTier).toMatchObject({
        tier: 2,
        threshold: 500,
        remaining: 350,
      })
    })

    test('寄り道は1回のツーリングで立ち寄ったスポットの数を、いちばん多いツーリングで数える', async () => {
      const user = await createInitializedUser()
      const { myUserBikeId } = await registerBike(user)
      const touringA = await createTestTouring(user.token, myUserBikeId, {
        title: '房総',
        startDate: '2026-12-01T08:00:00Z',
        endDate: '2026-12-01T18:00:00Z',
      })
      const touringB = await createTestTouring(user.token, myUserBikeId, {
        title: '秩父',
        startDate: '2026-12-02T08:00:00Z',
        endDate: '2026-12-02T18:00:00Z',
      })

      for (const name of ['道の駅', '灯台', '海鮮丼']) {
        await createTestSpot(user.token, myUserBikeId, touringA, { name })
      }
      // 休憩とスキップしたスポットは数えない
      await createTestSpot(user.token, myUserBikeId, touringA, {
        type: 'BREAK',
        name: 'コンビニ',
      })
      const skippedSpotId = await createTestSpot(
        user.token,
        myUserBikeId,
        touringA,
        { name: '寄れなかった滝' }
      )
      const skipRes = await app.request(
        `/api/v1/user-bike/bike/${myUserBikeId}/tourings/${touringA}/spots/${skippedSpotId}`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${user.token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ isSkipped: true }),
        }
      )
      expect(skipRes.status).toBe(200)
      // 別のツーリングのスポットは足し合わせない
      for (const name of ['峠', 'ダム']) {
        await createTestSpot(user.token, myUserBikeId, touringB, { name })
      }

      // スポットを記録したときに判定され、獲得の演出に出る
      const unseenSpot = (await getUnseenAwards(user)).filter(
        (a) => a.category === 'TOURING_SPOT'
      )
      expect(unseenSpot.map((a) => a.title)).toEqual([
        'はじめての寄り道',
        '寄り道好き',
      ])

      const book = await getAwardBook(user)
      const spot = book.userAwards.find((p) => p.category === 'TOURING_SPOT')
      expect(spot?.currentValue).toBe(3)
      expect(spot?.achievedTierCount).toBe(2)
      expect(spot?.nextTier).toMatchObject({
        tier: 3,
        threshold: 5,
        remaining: 2,
      })
    })

    test('1回あたりの上限を超える距離のツーリングは距離に数えない', async () => {
      const user = await createInitializedUser()
      const { myUserBikeId } = await registerBike(user)

      await createTestTouring(user.token, myUserBikeId, {
        title: '打ち間違い',
        startDate: '2026-12-01T08:00:00Z',
        endDate: '2026-12-01T18:00:00Z',
        startMileage: 1000,
        endMileage: 99_999,
      })

      const book = await getAwardBook(user)
      const distance = book.userAwards.find(
        (p) => p.category === 'TOURING_DISTANCE'
      )
      expect(distance?.currentValue).toBe(0)
      expect(distance?.achievedTierCount).toBe(0)
    })

    test('記録を消しても獲得したバッジは取り消さない', async () => {
      const user = await createInitializedUser()
      const { myUserBikeId } = await registerBike(user)
      const fuelLogId = await createTestFuelLog(user.token, myUserBikeId, {
        refueledAt: '2026-12-01T10:00:00Z',
        mileage: 100,
        amount: 5,
        totalPrice: 900,
      })

      const deleteRes = await app.request(
        `/api/v1/user-bike/bike/${myUserBikeId}/fuel-logs`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${user.token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ fuelLogId }),
        }
      )
      expect(deleteRes.status).toBe(200)

      const book = await getAwardBook(user)
      const fuel = book.userAwards.find((p) => p.category === 'FUEL_COUNT')
      expect(fuel?.currentValue).toBe(0)
      expect(fuel?.achievedTierCount).toBe(1)
      expect(fuel?.tiers[0]?.achievedAt).not.toBeNull()
      // 獲得済みの段階には戻らず、次の段階を目標にする
      expect(fuel?.nextTier?.tier).toBe(2)
    })
  })

  describe('愛車ごとのバッジ', () => {
    test('2台の愛車がそれぞれ同じ段階のバッジを獲得できる', async () => {
      const user = await createInitializedUser()
      await registerBike(user, {
        nickname: '一号車',
        totalMileage: 6000,
      })
      await registerBike(user, {
        nickname: '二号車',
        totalMileage: 6000,
      })

      const book = await getAwardBook(user)
      expect(book.bikeAwards).toHaveLength(2)
      for (const group of book.bikeAwards) {
        expect(group.status).toBe('OWN')
        const odometer = group.categories.find(
          (p) => p.category === 'BIKE_ODOMETER'
        )
        expect(odometer?.achievedTierCount).toBe(2)
      }
      expect(book.bikeAwards.map((g) => g.bikeName).sort()).toEqual([
        '一号車',
        '二号車',
      ])
      // 愛車ごとのバッジ2つずつと、台数のバッジ（1台目・2台目）
      expect(book.achievedCount).toBe(6)

      const unseen = await getUnseenAwards(user)
      expect(unseen.filter((a) => a.bikeName === '一号車')).toHaveLength(2)
      expect(unseen.filter((a) => a.bikeName === '二号車')).toHaveLength(2)
    })

    test('myBikeId を指定すると愛車ごとのバッジをその愛車に絞る', async () => {
      const user = await createInitializedUser()
      const first = await registerBike(user, {
        totalMileage: 1200,
      })
      await registerBike(user, { totalMileage: 1200 })

      const book = await getAwardBook(user, `?myBikeId=${first.myUserBikeId}`)
      expect(book.bikeAwards).toHaveLength(1)
      expect(book.bikeAwards[0]?.myUserBikeId).toBe(first.myUserBikeId)
      // 件数は絞らずに数える（愛車ごとのバッジ1つずつと、台数のバッジ2つ）
      expect(book.achievedCount).toBe(4)
    })

    test('愛車を削除してもバッジは獲得時の名前で残る', async () => {
      const user = await createInitializedUser()
      const { myUserBikeId } = await registerBike(user, {
        nickname: '初代の相棒',
        totalMileage: 1500,
      })
      await prisma.tUserMyBike.delete({ where: { id: myUserBikeId } })

      const book = await getAwardBook(user)
      // 愛車ごとのバッジと「はじめての愛車」
      expect(book.achievedCount).toBe(2)
      expect(book.bikeAwards).toHaveLength(1)
      expect(book.bikeAwards[0]).toMatchObject({
        myUserBikeId: null,
        bikeName: '初代の相棒',
        status: 'DELETED',
      })
      expect(book.bikeAwards[0]?.categories[0]?.currentValue).toBeNull()
      // 獲得した「慣らし完了」だけを見せる
      expect(
        book.bikeAwards[0]?.categories[0]?.tiers.map((t) => t.title)
      ).toEqual(['慣らし完了'])
    })
  })

  describe('二重登録と初回判定', () => {
    test('何度判定しても同じバッジは増えない', async () => {
      const user = await createInitializedUser()
      await registerBike(user, { totalMileage: 1500 })

      const first = await getAwardBook(user)
      const second = await getAwardBook(user)
      // 愛車ごとのバッジと「はじめての愛車」
      expect(first.achievedCount).toBe(2)
      expect(second.achievedCount).toBe(2)

      const rows = await prisma.tUserAward.count({
        where: { userId: user.userId },
      })
      expect(rows).toBe(2)
    })

    test('初回判定ではこれまでの記録で獲得した分を isRetroactive 付きで返す', async () => {
      const user = await createTestUser()
      const { myUserBikeId } = await registerBike(user)
      // バッジの仕組みができる前の記録を想定して、判定を通さずに保存する
      await prisma.tUserMyBikeFuelLog.create({
        data: {
          userMyBikeId: myUserBikeId,
          amount: 5,
          price: 900,
          mileage: 100,
          previousMileage: 0,
          refueledAt: new Date('2026-11-01T10:00:00Z'),
        },
      })
      await prisma.mUser.update({
        where: { id: user.userId },
        data: { awardsInitializedAt: null },
      })
      await prisma.tUserAward.deleteMany({ where: { userId: user.userId } })

      const unseen = await getUnseenAwards(user)
      expect(unseen.map((a) => a.category).sort()).toEqual([
        'BIKE_COUNT',
        'FUEL_COUNT',
      ])
      expect(unseen.every((a) => a.tier === 1 && a.isRetroactive)).toBe(true)
    })
  })

  describe('POST /api/v1/awards/seen', () => {
    test('見たアワードは未確認から外れる', async () => {
      const user = await createInitializedUser()
      await registerBike(user, { totalMileage: 1500 })
      const unseen = await getUnseenAwards(user)
      expect(unseen).toHaveLength(2)

      const res = await markAsSeen(
        user,
        unseen.map((a) => a.userAwardId)
      )
      expect(res.status).toBe(200)
      const json = await res.json()
      expect(json.data.updatedCount).toBe(2)
      expect(await getUnseenAwards(user)).toEqual([])
    })

    test('他のユーザーのアワードは更新しない', async () => {
      const owner = await createInitializedUser()
      const other = await createInitializedUser()
      await registerBike(owner, { totalMileage: 1500 })
      const unseen = await getUnseenAwards(owner)

      const res = await markAsSeen(
        other,
        unseen.map((a) => a.userAwardId)
      )
      const json = await res.json()
      expect(json.data.updatedCount).toBe(0)
      expect(await getUnseenAwards(owner)).toHaveLength(2)
    })

    test('IDが空のときはバリデーションエラーになる', async () => {
      const user = await createInitializedUser()
      const res = await markAsSeen(user, [])
      expect(res.status).toBe(400)
    })
  })

  describe('GET /api/v1/awards の集計', () => {
    test('次の目標と最新のバッジを返す', async () => {
      const user = await createInitializedUser()
      const { myUserBikeId } = await registerBike(user)
      await createTestFuelLog(user.token, myUserBikeId, {
        refueledAt: '2026-12-01T10:00:00Z',
        mileage: 100,
        amount: 5,
        totalPrice: 900,
      })

      const book = await getAwardBook(user)
      expect(book.latestAward).toMatchObject({
        category: 'FUEL_COUNT',
        tier: 1,
      })
      expect(book.nextGoal).not.toBeNull()
      // バッジの総数 = ユーザー単位の段階の合計 + 所有中の愛車1台分の段階
      const userTotal = book.userAwards.reduce(
        (sum, p) => sum + p.totalTierCount,
        0
      )
      const bikeTotal =
        book.bikeAwards[0]?.categories.reduce(
          (sum, p) => sum + p.totalTierCount,
          0
        ) ?? 0
      expect(book.totalCount).toBe(userTotal + bikeTotal)
    })
  })

  describe('GET /api/v1/awards/:userAwardId/share-image', () => {
    async function getShareImage(
      token: string,
      userAwardId: string,
      query = ''
    ) {
      return app.request(`/api/v1/awards/${userAwardId}/share-image${query}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
    }

    /** 最後に描いた共有画像の内容と形 */
    function getLastRendered(): [AwardShareCard, string] {
      const call = renderAwardShareImageMock.mock.lastCall as unknown as
        | [AwardShareCard, string]
        | undefined
      if (!call) throw new Error('共有画像を描いていません')
      return call
    }

    /** 愛車を登録して「はじめての愛車」と「慣らし完了」を獲得したユーザー */
    async function createUserWithBikeAwards() {
      const user = await createInitializedUser()
      await registerBike(user, { nickname: '共有号', totalMileage: 1200 })
      const book = await getAwardBook(user)
      const odometerTier = book.bikeAwards[0]?.categories
        .find((c) => c.category === 'BIKE_ODOMETER')
        ?.tiers.find((t) => t.tier === 1)
      const bikeCountTier = book.userAwards
        .find((c) => c.category === 'BIKE_COUNT')
        ?.tiers.find((t) => t.tier === 1)
      if (!odometerTier?.userAwardId || !bikeCountTier?.userAwardId) {
        throw new Error('バッジを獲得していません')
      }
      return {
        user,
        odometerAwardId: odometerTier.userAwardId,
        bikeCountAwardId: bikeCountTier.userAwardId,
      }
    }

    test('バッジコレクションの獲得した段階に userAwardId が付き、未獲得は null になる', async () => {
      const { user } = await createUserWithBikeAwards()
      const book = await getAwardBook(user)
      const fuelTiers = book.userAwards.find(
        (c) => c.category === 'FUEL_COUNT'
      )?.tiers
      expect(fuelTiers?.every((t) => t.userAwardId === null)).toBe(true)
    })

    test('愛車ごとのバッジは、ライダーと獲得したときの愛車の名前を入れた横長の PNG を返す', async () => {
      const { user, odometerAwardId } = await createUserWithBikeAwards()

      const res = await getShareImage(user.token, odometerAwardId)

      expect(res.status).toBe(200)
      expect(res.headers.get('Content-Type')).toBe('image/png')
      const [card, format] = getLastRendered()
      expect(format).toBe('wide')
      expect(card).toMatchObject({
        category: 'BIKE_ODOMETER',
        tier: 1,
        grade: 'BRONZE',
        bikeName: '共有号',
      })
      expect(card.riderName).toMatch(/^テストユーザー_/)
    })

    test('名前を入れないと選ぶと、ライダーも愛車も null で縦長に描く', async () => {
      const { user, odometerAwardId } = await createUserWithBikeAwards()

      const res = await getShareImage(
        user.token,
        odometerAwardId,
        '?format=tall&rider=0&bike=0'
      )

      expect(res.status).toBe(200)
      const [card, format] = getLastRendered()
      expect(format).toBe('tall')
      expect(card.riderName).toBeNull()
      expect(card.bikeName).toBeNull()
    })

    test('ライダーのバッジには愛車の名前を入れない', async () => {
      const { user, bikeCountAwardId } = await createUserWithBikeAwards()

      const res = await getShareImage(user.token, bikeCountAwardId)

      expect(res.status).toBe(200)
      const [card] = getLastRendered()
      expect(card.category).toBe('BIKE_COUNT')
      expect(card.bikeName).toBeNull()
    })

    test('ゲストはバッジを獲得できないため 403 を返し、描かない', async () => {
      const guest = await createGuestUser()

      const res = await getShareImage(guest.token, 'award-1')

      expect(res.status).toBe(403)
      expect(renderAwardShareImageMock).not.toHaveBeenCalled()
    })

    test('ほかのユーザーのバッジは 404 を返し、描かない', async () => {
      const { odometerAwardId } = await createUserWithBikeAwards()
      const other = await createInitializedUser()

      const res = await getShareImage(other.token, odometerAwardId)

      expect(res.status).toBe(404)
      expect(renderAwardShareImageMock).not.toHaveBeenCalled()
    })

    test('形の指定が誤っていればバリデーションエラーになる', async () => {
      const { user, odometerAwardId } = await createUserWithBikeAwards()

      const res = await getShareImage(
        user.token,
        odometerAwardId,
        '?format=square'
      )

      expect(res.status).toBe(400)
    })

    test('描けなかったときは 500 を返す', async () => {
      const { user, odometerAwardId } = await createUserWithBikeAwards()
      renderAwardShareImageMock.mockRejectedValueOnce(
        new Error('フォントを取得できませんでした')
      )
      vi.spyOn(console, 'error').mockImplementation(() => undefined)

      const res = await getShareImage(user.token, odometerAwardId)

      expect(res.status).toBe(500)
    })
  })
})
