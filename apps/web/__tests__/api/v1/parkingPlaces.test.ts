import { beforeEach, describe, expect, test } from 'vitest'
import { prisma } from '@repo/database'
import { addDaysToDateOnly, toJstDateOnly } from '@repo/shared-domain'
import type {
  ApiResponseParkingPlaceDetail,
  ApiResponseParkingPlaceSearch,
} from '@repo/shared-types'
import { app } from '@/lib/api/server/app'
import {
  createGuestUser,
  createTestUser,
  testAuthRequired,
} from '../../helpers/authHelper'
import { createTestUserBike } from '../../helpers/bikeHelper'
import { createIsolatedLocation } from '../../helpers/parkingPlaceHelper'
import {
  expect404Error,
  expectValidationError,
} from '../../helpers/validationHelper'

const BASE = '/api/v1/parking-places'
const today = toJstDateOnly(new Date())
const daysFromToday = (days: number) => addDaysToDateOnly(today, days)
/** 南北に `meters` ずらした地点 */
const moveNorth = (
  location: { latitude: number; longitude: number },
  meters: number
) => ({ ...location, latitude: location.latitude + meters / 111_195 })

const request = async (
  token: string,
  path: string,
  method: 'GET' | 'POST' | 'DELETE' = 'GET',
  body?: unknown
) => {
  const res = await app.request(`${BASE}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  return { status: res.status, json: await res.json() }
}

describe('Parking Places API Endpoints', () => {
  let token: string
  let userId: string
  let location: { latitude: number; longitude: number }

  beforeEach(async () => {
    const user = await createTestUser()
    token = user.token
    userId = user.userId
    location = createIsolatedLocation()
  })

  const createPlace = async (
    body: Record<string, unknown> = {},
    asToken = token
  ): Promise<string> => {
    const { status, json } = await request(asToken, '', 'POST', {
      kind: 'PARKING',
      name: 'テスト駐車場',
      ...location,
      ...body,
    })
    expect(status).toBe(201)
    return json.data.placeId
  }

  const report = async (
    placeId: string,
    body: Record<string, unknown> = {},
    asToken = token
  ) =>
    request(asToken, `/${placeId}/reports`, 'POST', {
      couldPark: true,
      visitedOn: today,
      ...body,
    })

  const search = async (
    params: Record<string, string> = {},
    asToken = token
  ): Promise<ApiResponseParkingPlaceSearch> => {
    const query = new URLSearchParams({
      lat: String(location.latitude),
      lng: String(location.longitude),
      ...params,
    })
    const { status, json } = await request(asToken, `?${query}`)
    expect(status).toBe(200)
    return json.data
  }

  const getDetail = async (
    placeId: string,
    query = '',
    asToken = token
  ): Promise<ApiResponseParkingPlaceDetail> => {
    const { status, json } = await request(asToken, `/${placeId}${query}`)
    expect(status).toBe(200)
    return json.data
  }

  test.each([
    ['', 'GET'],
    ['', 'POST'],
    ['/x', 'GET'],
    ['/x/reports', 'POST'],
    ['/x/reports/y', 'DELETE'],
    ['/x/flags', 'POST'],
  ] as const)('未認証の場合は 401（%s %s）', async (path, method) => {
    await testAuthRequired(`${BASE}${path}`, method)
  })

  test.each([
    ['?lat=35&lng=139', 'GET'],
    ['', 'POST'],
    ['/x', 'GET'],
    ['/x/reports', 'POST'],
    ['/x/reports/y', 'DELETE'],
    ['/x/flags', 'POST'],
  ] as const)('ゲストの場合は 403（%s %s）', async (path, method) => {
    const guest = await createGuestUser()
    const { status, json } = await request(guest.token, path, method)
    expect(status).toBe(403)
    expect(json.errorCode).toBe('FORBIDDEN')
  })

  describe('GET /', () => {
    test('半径内の場所だけを近い順に返す', async () => {
      const far = await createPlace({
        name: '遠い',
        ...moveNorth(location, 900),
      })
      const near = await createPlace({
        name: '近い',
        ...moveNorth(location, 100),
      })
      await createPlace({ name: '範囲外', ...moveNorth(location, 1100) })

      const { places } = await search({ radius: '1000' })
      expect(places.map((p) => p.placeId)).toEqual([near, far])
      expect(places[0]).toMatchObject({
        name: '近い',
        distanceMeters: 100,
        fit: null,
        summary: { reporterCount: 0, lastReportedMonth: null, isStale: false },
      })
    })

    test('種類で絞り込める', async () => {
      await createPlace()
      const lodging = await createPlace({
        kind: 'LODGING',
        name: '宿',
        lodgingParkingLocation: 'ON_SITE',
      })
      const { places } = await search({ kind: 'LODGING' })
      expect(places.map((p) => p.placeId)).toEqual([lodging])
    })

    test('屋根・24時間・地球ロックで絞り込める', async () => {
      const covered = await createPlace({ isAllDay: true })
      await report(covered, { isCovered: true, canGroundLock: true })
      await createPlace({
        ...moveNorth(location, 100),
        isAllDay: false,
        name: '屋根なし',
      })

      for (const key of ['covered', 'allDay', 'groundLock']) {
        const filtered = await search({ [key]: 'true' })
        expect(filtered.places.map((p) => p.placeId)).toEqual([covered])
        // 'false' は「絞り込まない」と同じ
        expect((await search({ [key]: 'false' })).places).toHaveLength(2)
      }
    })

    test('愛車の排気量で判定し、fitOnly で置けない場所だけを除く', async () => {
      const { myUserBikeId } = await createTestUserBike(token, {
        displacement: 400,
      })
      const parked = await createPlace()
      await report(parked, { myUserBikeId })
      const notFit = await createPlace(moveNorth(location, 100))
      await report(notFit, { displacementLimit: 'UP_TO_125' })
      const unknown = await createPlace(moveNorth(location, 200))

      const all = await search({ myUserBikeId })
      expect(all.places.map((p) => [p.placeId, p.fit])).toEqual([
        [parked, 'PARKED'],
        [notFit, 'NOT_FIT'],
        [unknown, 'UNKNOWN'],
      ])
      expect(all.excludedNotFitCount).toBe(0)

      const fitOnly = await search({ myUserBikeId, fitOnly: 'true' })
      expect(fitOnly.places.map((p) => p.placeId)).toEqual([parked, unknown])
      expect(fitOnly.excludedNotFitCount).toBe(1)
    })

    test('予約制を除くと、予約が必要な場所だけが消える', async () => {
      const place = (index: number, reservation?: string) =>
        createPlace({ ...moveNorth(location, index * 100), reservation })
      const required = await place(0, 'REQUIRED')
      const partial = await place(1, 'PARTIAL')
      const notRequired = await place(2, 'NOT_REQUIRED')
      const unknown = await place(3)

      expect(
        (await search()).places.map((p) => [p.placeId, p.reservation])
      ).toEqual([
        [required, 'REQUIRED'],
        [partial, 'PARTIAL'],
        [notRequired, 'NOT_REQUIRED'],
        [unknown, null],
      ])
      const filtered = await search({ noReservation: 'true' })
      expect(filtered.places.map((p) => p.placeId)).toEqual([
        partial,
        notRequired,
        unknown,
      ])
    })

    test('ほかの人の愛車を指定すると 403', async () => {
      const other = await createTestUser()
      const { myUserBikeId } = await createTestUserBike(other.token, {
        displacement: 400,
      })
      const { status } = await request(
        token,
        `?lat=0&lng=0&myUserBikeId=${myUserBikeId}`
      )
      expect(status).toBe(403)
    })

    test.each([
      '',
      '?lat=&lng=139',
      '?lat=91&lng=139',
      '?lat=abc&lng=139',
      '?lat=35&lng=139&radius=20001',
      '?lat=35&lng=139&covered=1',
      '?lat=35&lng=139&kind=HOTEL',
    ])('クエリが不正な場合は 400（%s）', async (query) => {
      const { status, json } = await request(token, query)
      expect(status).toBe(400)
      expectValidationError(json)
    })
  })

  describe('POST /', () => {
    test('最初の報告も同時に登録できる', async () => {
      const placeId = await createPlace({
        address: ' 東京都千代田区 ',
        feeNote: '1時間200円',
        capacity: 12,
        isAllDay: true,
        report: { couldPark: true, visitedOn: today, isCovered: true },
      })
      const detail = await getDetail(placeId)
      expect(detail).toMatchObject({
        address: '東京都千代田区',
        feeNote: '1時間200円',
        capacity: 12,
        isAllDay: true,
        lodgingParkingLocation: null,
        summary: { reporterCount: 1 },
      })
      expect(detail.reports).toHaveLength(1)
    })

    test('同時に送った報告が不正なら、場所も登録しない', async () => {
      const { status } = await request(token, '', 'POST', {
        kind: 'PARKING',
        name: '登録されない',
        ...location,
        report: { couldPark: true, visitedOn: daysFromToday(1) },
      })
      expect(status).toBe(400)
      expect((await search()).places).toEqual([])
    })

    test('30m以内に同じ種類の場所があると、候補つきの 409 になる', async () => {
      const placeId = await createPlace({ name: '既存' })
      const body = {
        kind: 'PARKING',
        name: '新規',
        ...moveNorth(location, 20),
      }
      const { status, json } = await request(token, '', 'POST', body)
      expect(status).toBe(409)
      expect(json).toMatchObject({
        errorCode: 'CONFLICT',
        details: {
          candidates: [{ placeId, name: '既存', distanceMeters: 20 }],
        },
      })

      // 種類が違う・離れている・force のいずれかなら登録できる
      await createPlace({ ...body, kind: 'LODGING' })
      await createPlace({ ...body, ...moveNorth(location, 40) })
      await createPlace({ ...body, force: true })
    })

    test('駐車場所は、駐車場には指定できない', async () => {
      const { status, json } = await request(token, '', 'POST', {
        kind: 'PARKING',
        name: 'テスト',
        ...location,
        lodgingParkingLocation: 'ON_SITE',
      })
      expect(status).toBe(400)
      expectValidationError(json)
    })

    test('24時間に20件を超えて登録できない', async () => {
      await prisma.mParkingPlace.createMany({
        data: Array.from({ length: 20 }, (_, i) => ({
          kind: 'PARKING' as const,
          name: `登録済み${i}`,
          ...location,
          createdByUserId: userId,
        })),
      })
      const { status, json } = await request(token, '', 'POST', {
        kind: 'LODGING',
        name: '21件目',
        ...location,
      })
      expect(status).toBe(429)
      expect(json.errorCode).toBe('TOO_MANY_REQUESTS')
    })
  })

  describe('GET /:placeId', () => {
    test('ほかの人には訪問日・排気量・投稿者を伏せ、自分の報告だけ日付を返す', async () => {
      const { myUserBikeId } = await createTestUserBike(token, {
        displacement: 399,
      })
      const placeId = await createPlace()
      await report(placeId, { myUserBikeId, comment: '停めやすい' })
      const other = await createTestUser()

      const mine = (await getDetail(placeId)).reports[0]
      expect(mine).toMatchObject({ isMine: true, visitedOn: today })

      const { json } = await request(other.token, `/${placeId}`)
      expect(json.data.reports).toEqual([
        {
          reportId: expect.any(String),
          couldPark: true,
          failReasons: [],
          displacementClass: 'UP_TO_400',
          comment: '停めやすい',
          visitedMonth: today.slice(0, 7),
          visitedOn: null,
          isMine: false,
        },
      ])
      expect(JSON.stringify(json)).not.toContain(userId)
      expect(JSON.stringify(json)).not.toContain(today)
    })

    test('判定の理由と、条件ごとの人数を返す', async () => {
      const { myUserBikeId } = await createTestUserBike(token, {
        displacement: 400,
      })
      const placeId = await createPlace()
      await report(placeId, { displacementLimit: 'UP_TO_125', isCovered: true })
      const other = await createTestUser()
      await report(placeId, { isCovered: false }, other.token)

      const detail = await getDetail(placeId, `?myUserBikeId=${myUserBikeId}`)
      expect(detail).toMatchObject({
        fit: 'NOT_FIT',
        fitReason: { code: 'OVER_LIMIT', displacementLimit: 'UP_TO_125' },
        summary: { reporterCount: 2 },
        conditions: {
          isCovered: { value: false, agreedCount: 1, answeredCount: 2 },
          surface: null,
        },
      })
    })

    test('駐車の予約は、登録時の値より新しい報告を優先する', async () => {
      const placeId = await createPlace({ reservation: 'NOT_REQUIRED' })
      expect(await getDetail(placeId)).toMatchObject({
        reservation: 'NOT_REQUIRED',
        conditions: { reservation: null },
      })

      await report(placeId, {
        couldPark: false,
        failReasons: ['RESERVATION_REQUIRED'],
      })
      expect(await getDetail(placeId)).toMatchObject({
        reservation: 'REQUIRED',
        conditions: {
          reservation: { value: 'REQUIRED', agreedCount: 1, answeredCount: 1 },
        },
      })
    })

    test('存在しない場所は 404', async () => {
      const { status, json } = await request(token, '/unknown')
      expect(status).toBe(404)
      expect404Error(json)
    })
  })

  describe('POST /:placeId/reports', () => {
    test('置けなかったときは理由が必要で、置けたときは理由を付けられない', async () => {
      const placeId = await createPlace()
      expect((await report(placeId, { couldPark: false })).status).toBe(400)
      expect((await report(placeId, { failReasons: ['FULL'] })).status).toBe(
        400
      )
      expect(
        (await report(placeId, { couldPark: false, failReasons: ['FULL'] }))
          .status
      ).toBe(201)
    })

    test.each([
      [1, 400],
      [0, 201],
      [-365, 201],
      [-366, 400],
    ])('訪問日が%d日後のとき %d', async (days, expected) => {
      const placeId = await createPlace()
      const { status } = await report(placeId, {
        visitedOn: daysFromToday(days),
      })
      expect(status).toBe(expected)
    })

    test('ほかの人の愛車では報告できない', async () => {
      const placeId = await createPlace()
      const other = await createTestUser()
      const { myUserBikeId } = await createTestUserBike(other.token, {
        displacement: 400,
      })
      expect((await report(placeId, { myUserBikeId })).status).toBe(403)
    })

    test('24時間に30件を超えて報告できない（同時に送っても超えない）', async () => {
      const placeId = await createPlace()
      await prisma.tParkingPlaceReport.createMany({
        data: Array.from({ length: 28 }, () => ({
          placeId,
          userId,
          couldPark: true,
          visitedAt: new Date(`${today}T00:00:00Z`),
        })),
      })
      const results = await Promise.all(
        Array.from({ length: 4 }, () => report(placeId))
      )
      expect(results.map((r) => r.status).sort()).toEqual([201, 201, 429, 429])
    })
  })

  describe('DELETE /:placeId/reports/:reportId', () => {
    test('自分の報告だけ削除できる', async () => {
      const placeId = await createPlace()
      const { json } = await report(placeId)
      const path = `/${placeId}/reports/${json.data.reportId}`
      const other = await createTestUser()

      expect((await request(other.token, path, 'DELETE')).status).toBe(404)
      expect((await request(token, path, 'DELETE')).status).toBe(200)
      expect((await getDetail(placeId)).reports).toEqual([])
    })
  })

  describe('POST /:placeId/flags', () => {
    const flag = (placeId: string, asToken: string) =>
      request(asToken, `/${placeId}/flags`, 'POST', { reason: 'NOT_EXIST' })

    test('同じ人は1回だけ通報でき、3人から通報されると非表示になる', async () => {
      const placeId = await createPlace()
      const others = [await createTestUser(), await createTestUser()]

      expect((await flag(placeId, token)).status).toBe(201)
      expect((await flag(placeId, token)).status).toBe(409)
      expect((await getDetail(placeId)).isFlaggedByMe).toBe(true)

      expect((await flag(placeId, others[0]!.token)).status).toBe(201)
      expect((await search()).places).toHaveLength(1)
      expect((await flag(placeId, others[1]!.token)).status).toBe(201)

      expect((await search()).places).toEqual([])
      expect((await request(token, `/${placeId}`)).status).toBe(404)
      expect((await report(placeId)).status).toBe(404)
    })

    test('運営が対応した通報は数えず、公開に戻した直後の1件では非表示にならない', async () => {
      const placeId = await createPlace()
      const others = [
        await createTestUser(),
        await createTestUser(),
        await createTestUser(),
      ]
      await flag(placeId, token)
      await flag(placeId, others[0]!.token)
      await flag(placeId, others[1]!.token)
      expect((await search()).places).toEqual([])

      await prisma.tParkingPlaceFlag.updateMany({
        where: { placeId },
        data: { resolvedAt: new Date() },
      })
      await prisma.mParkingPlace.update({
        where: { id: placeId },
        data: { isHidden: false },
      })

      expect((await flag(placeId, others[2]!.token)).status).toBe(201)
      expect((await search()).places).toHaveLength(1)
      // 対応済みでも、同じ人は通報し直せない
      expect((await flag(placeId, token)).status).toBe(409)
    })
  })

  test('登録者が退会して完全に削除されても、場所は残り報告は消える', async () => {
    const placeId = await createPlace()
    await report(placeId)
    const other = await createTestUser()

    await prisma.mUser.delete({ where: { id: userId } })

    const detail = await getDetail(placeId, '', other.token)
    expect(detail.reports).toEqual([])
    expect(detail.summary.reporterCount).toBe(0)
  })
})
