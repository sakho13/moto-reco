import { beforeEach, describe, expect, test } from 'vitest'
import { prisma } from '@repo/database'
import {
  addDaysToDateOnly,
  GUEST_ACCOUNT_LIMITS,
  toJstDateOnly,
} from '@repo/shared-domain'
import { app } from '@/lib/api/server/app'
import {
  createGuestUser,
  createTestUser,
  testAuthRequired,
} from '../../helpers/authHelper'
import { createTestUserBike } from '../../helpers/bikeHelper'
import {
  expect404Error,
  expectValidationError,
} from '../../helpers/validationHelper'

const today = toJstDateOnly(new Date())
const daysFromToday = (days: number) => addDaysToDateOnly(today, days)

const request = (
  token: string,
  path: string,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' = 'GET',
  body?: unknown
) =>
  app.request(path, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })

describe('Insurance API Endpoints', () => {
  let token: string
  let myUserBikeId: string
  let basePath: string

  beforeEach(async () => {
    const user = await createTestUser()
    token = user.token
    const bike = await createTestUserBike(token, {
      displacement: 400,
      nickname: '保険テストバイク',
    })
    myUserBikeId = bike.myUserBikeId
    basePath = `/api/v1/user-bike/bike/${myUserBikeId}/insurances`
  })

  const create = async (body: Record<string, unknown>) => {
    const res = await request(token, basePath, 'POST', body)
    const json = await res.json()
    return { res, json }
  }

  describe('POST /api/v1/user-bike/bike/:id/insurances', () => {
    test('Authorizationヘッダーが未指定の場合にエラーとなる', async () => {
      await testAuthRequired(basePath, 'POST')
    })

    test('必須項目だけで自賠責保険を登録できる', async () => {
      const { res, json } = await create({
        type: 'COMPULSORY',
        startDate: daysFromToday(-365),
        endDate: daysFromToday(365),
      })

      expect(res.status).toBe(201)
      expect(json.data.insurance).toMatchObject({
        type: 'COMPULSORY',
        typeName: '自賠責保険',
        startDate: daysFromToday(-365),
        endDate: daysFromToday(365),
        insurerName: null,
        policyNumber: null,
        premium: null,
        coverageNote: null,
        memo: null,
        status: 'ACTIVE',
        isExpired: false,
        daysUntilExpiry: 365,
      })
      expect(json.data.insurance.insuranceId).toEqual(expect.any(String))
    })

    test('任意保険を全項目つきで登録できる', async () => {
      const { res, json } = await create({
        type: 'VOLUNTARY',
        startDate: daysFromToday(-340),
        endDate: daysFromToday(25),
        insurerName: 'テスト損保',
        policyNumber: 'P-0001',
        premium: 32000,
        coverageNote: '対人・対物無制限',
        memo: 'ロードサービス付き',
      })

      expect(res.status).toBe(201)
      expect(json.data.insurance).toMatchObject({
        typeName: '任意保険',
        insurerName: 'テスト損保',
        premium: 32000,
        coverageNote: '対人・対物無制限',
        status: 'EXPIRING_SOON',
        daysUntilExpiry: 25,
      })
    })

    test('満了日が開始日より前の場合はバリデーションエラー', async () => {
      const { res, json } = await create({
        type: 'COMPULSORY',
        startDate: daysFromToday(10),
        endDate: daysFromToday(9),
      })
      expect(res.status).toBe(400)
      expectValidationError(json)
    })

    test('必須項目が不足している場合はバリデーションエラー', async () => {
      const { res, json } = await create({ type: 'COMPULSORY' })
      expect(res.status).toBe(400)
      expectValidationError(json)
    })

    test('自賠責保険に補償内容を指定するとバリデーションエラー', async () => {
      const { res, json } = await create({
        type: 'COMPULSORY',
        startDate: daysFromToday(0),
        endDate: daysFromToday(365),
        coverageNote: '対人',
      })
      expect(res.status).toBe(400)
      expectValidationError(json)
    })

    test('他ユーザーのバイクには登録できない', async () => {
      const other = await createTestUser()
      const res = await request(other.token, basePath, 'POST', {
        type: 'COMPULSORY',
        startDate: daysFromToday(0),
        endDate: daysFromToday(365),
      })
      expect(res.status).toBe(404)
      expect404Error(await res.json())
    })

    test(`ゲストは${GUEST_ACCOUNT_LIMITS.INSURANCE}件までしか登録できない`, async () => {
      const guest = await createGuestUser()
      const guestBike = await createTestUserBike(guest.token, {
        displacement: 125,
      })
      const guestPath = `/api/v1/user-bike/bike/${guestBike.myUserBikeId}/insurances`
      const body = {
        type: 'COMPULSORY',
        startDate: daysFromToday(0),
        endDate: daysFromToday(365),
      }

      for (let i = 0; i < GUEST_ACCOUNT_LIMITS.INSURANCE; i++) {
        const res = await request(guest.token, guestPath, 'POST', body)
        expect(res.status).toBe(201)
      }

      const res = await request(guest.token, guestPath, 'POST', body)
      const json = await res.json()
      expect(res.status).toBe(400)
      expect(json.message).toBe(
        `ゲストアカウントは保険を${GUEST_ACCOUNT_LIMITS.INSURANCE}件まで登録できます`
      )
    })
  })

  describe('GET /api/v1/user-bike/bike/:id/insurances', () => {
    test('Authorizationヘッダーが未指定の場合にエラーとなる', async () => {
      await testAuthRequired(basePath, 'GET')
    })

    test('登録がなければ空配列を返す', async () => {
      const res = await request(token, basePath)
      const json = await res.json()
      expect(res.status).toBe(200)
      expect(json.data.insurances).toEqual([])
    })

    test('満了日の新しい順に返し、更新済みの契約は RENEWED になる', async () => {
      await create({
        type: 'COMPULSORY',
        startDate: daysFromToday(-720),
        endDate: daysFromToday(10),
      })
      await create({
        type: 'COMPULSORY',
        startDate: daysFromToday(11),
        endDate: daysFromToday(740),
      })
      await create({
        type: 'VOLUNTARY',
        startDate: daysFromToday(-400),
        endDate: daysFromToday(-35),
      })

      const res = await request(token, basePath)
      const json = await res.json()
      expect(res.status).toBe(200)
      expect(
        json.data.insurances.map(
          (item: { endDate: string; status: string }) => [
            item.endDate,
            item.status,
          ]
        )
      ).toEqual([
        [daysFromToday(740), 'NOT_STARTED'],
        [daysFromToday(10), 'RENEWED'],
        [daysFromToday(-35), 'EXPIRED'],
      ])
    })

    test('種別で絞り込める（更新済みの判定は保たれる）', async () => {
      await create({
        type: 'COMPULSORY',
        startDate: daysFromToday(-720),
        endDate: daysFromToday(10),
      })
      await create({
        type: 'COMPULSORY',
        startDate: daysFromToday(11),
        endDate: daysFromToday(740),
      })
      await create({
        type: 'VOLUNTARY',
        startDate: daysFromToday(-300),
        endDate: daysFromToday(65),
      })

      const res = await request(token, `${basePath}?type=VOLUNTARY`)
      const json = await res.json()
      expect(json.data.insurances).toHaveLength(1)
      expect(json.data.insurances[0].type).toBe('VOLUNTARY')

      const compulsory = await (
        await request(token, `${basePath}?type=COMPULSORY`)
      ).json()
      expect(
        compulsory.data.insurances.map(
          (item: { status: string }) => item.status
        )
      ).toEqual(['NOT_STARTED', 'RENEWED'])
    })

    test('不正な種別を指定した場合はバリデーションエラー', async () => {
      const res = await request(token, `${basePath}?type=OTHER`)
      expect(res.status).toBe(400)
      expectValidationError(await res.json())
    })

    test('他ユーザーのバイクの保険は取得できない', async () => {
      const other = await createTestUser()
      const res = await request(other.token, basePath)
      expect(res.status).toBe(404)
    })
  })

  describe('GET / PUT / DELETE /api/v1/user-bike/bike/:id/insurances/:insuranceId', () => {
    let insuranceId: string

    beforeEach(async () => {
      const { json } = await create({
        type: 'VOLUNTARY',
        startDate: daysFromToday(-100),
        endDate: daysFromToday(265),
        insurerName: '旧損保',
        coverageNote: '対人無制限',
      })
      insuranceId = json.data.insurance.insuranceId
    })

    test('1件取得できる', async () => {
      const res = await request(token, `${basePath}/${insuranceId}`)
      const json = await res.json()
      expect(res.status).toBe(200)
      expect(json.data.insurance).toMatchObject({
        insuranceId,
        insurerName: '旧損保',
      })
    })

    test('存在しない保険は404', async () => {
      const res = await request(token, `${basePath}/not-found`)
      expect(res.status).toBe(404)
      expect404Error(await res.json())
    })

    test('全項目を置き換えて更新できる（省略した任意項目は空になる）', async () => {
      const res = await request(token, `${basePath}/${insuranceId}`, 'PUT', {
        type: 'VOLUNTARY',
        startDate: daysFromToday(-100),
        endDate: daysFromToday(20),
        insurerName: '新損保',
        premium: 28000,
      })
      const json = await res.json()
      expect(res.status).toBe(200)
      expect(json.data.insurance).toMatchObject({
        insuranceId,
        insurerName: '新損保',
        premium: 28000,
        coverageNote: null,
        status: 'EXPIRING_SOON',
        daysUntilExpiry: 20,
      })
    })

    test('満了日を変えたときだけ、満了通知の送った記録を消す', async () => {
      await prisma.tUserMyBikeInsuranceReminder.create({
        data: { userMyBikeId: myUserBikeId, insuranceId, stage: 'UPCOMING' },
      })
      const countReminders = () =>
        prisma.tUserMyBikeInsuranceReminder.count({ where: { insuranceId } })
      const base = {
        type: 'VOLUNTARY',
        startDate: daysFromToday(-100),
        coverageNote: '対人無制限',
      }

      await request(token, `${basePath}/${insuranceId}`, 'PUT', {
        ...base,
        endDate: daysFromToday(265),
        insurerName: '名前だけ変更',
      })
      expect(await countReminders()).toBe(1)

      await request(token, `${basePath}/${insuranceId}`, 'PUT', {
        ...base,
        endDate: daysFromToday(300),
      })
      expect(await countReminders()).toBe(0)
    })

    test('他ユーザーは更新・削除できない', async () => {
      const other = await createTestUser()
      const body = {
        type: 'VOLUNTARY',
        startDate: daysFromToday(0),
        endDate: daysFromToday(1),
      }
      expect(
        (await request(other.token, `${basePath}/${insuranceId}`, 'PUT', body))
          .status
      ).toBe(404)
      expect(
        (await request(other.token, `${basePath}/${insuranceId}`, 'DELETE'))
          .status
      ).toBe(404)
    })

    test('削除できる', async () => {
      const res = await request(token, `${basePath}/${insuranceId}`, 'DELETE')
      expect(res.status).toBe(200)

      const after = await request(token, `${basePath}/${insuranceId}`)
      expect(after.status).toBe(404)
    })
  })
})
