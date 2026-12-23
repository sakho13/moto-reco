import { beforeEach, describe, expect, test } from 'vitest'
import { MAINTENANCE_ITEMS_MASTER } from '@repo/shared-types'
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

describe('Maintenance API Endpoints', () => {
  describe('GET /api/v1/maintenance/items', () => {
    let token: string
    let myUserBikeId: string
    let userBikeId: string

    beforeEach(async () => {
      const user = await createTestUser()
      token = user.token

      // テストバイクを作成
      const bike = await createTestUserBike(token, {
        displacement: 400,
        serialNumber: 'TEST-MAINTENANCE',
        nickname: 'テストバイク',
        totalMileage: 10000,
      })
      myUserBikeId = bike.myUserBikeId
      userBikeId = bike.userBikeId
    })

    test('Authorizationヘッダーが未指定の場合にエラーとなる', async () => {
      await testAuthRequired(
        `/api/v1/maintenance/items?myUserBikeId=${myUserBikeId}`,
        'GET'
      )
    })

    test('myUserBikeIdが未指定の場合にエラーとなる', async () => {
      const res = await app.request('/api/v1/maintenance/items', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      const json = await res.json()
      expect(res.status).toBe(400)
      expect(json.status).toBe('error')
      expect(json.errorCode).toBe('INVALID_REQUEST')
      expect(json.message).toBe('myUserBikeIdを指定してください')
    })

    test('存在しないmyUserBikeIdを指定した場合にエラーとなる', async () => {
      const res = await app.request(
        '/api/v1/maintenance/items?myUserBikeId=invalid-id',
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      const json = await res.json()
      expect404Error(json)
      expect(json.message).toBe('指定されたバイクが見つかりません')
    })

    test('他ユーザーのバイクIDを指定した場合にエラーとなる', async () => {
      // 別のユーザーとバイクを作成
      const otherUser = await createTestUser()
      const otherBike = await createTestUserBike(otherUser.token, {
        displacement: 250,
      })

      const res = await app.request(
        `/api/v1/maintenance/items?myUserBikeId=${otherBike.myUserBikeId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      const json = await res.json()
      expect404Error(json)
      expect(json.message).toBe('指定されたバイクが見つかりません')
    })

    test('メンテナンス項目一覧を取得できる', async () => {
      const res = await app.request(
        `/api/v1/maintenance/items?myUserBikeId=${myUserBikeId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      const json = await res.json()
      expect(res.status).toBe(200)
      expect(json.status).toBe('success')
      expect(json.message).toBe('メンテナンス項目取得成功')
      expect(json.data).toBeDefined()
      expect(json.data.maintenanceItems).toBeDefined()
      expect(Array.isArray(json.data.maintenanceItems)).toBe(true)
      expect(json.data.maintenanceItems.length).toBe(
        MAINTENANCE_ITEMS_MASTER.length
      )
    })

    test('メンテナンス項目の各項目に必要なフィールドが含まれている', async () => {
      const res = await app.request(
        `/api/v1/maintenance/items?myUserBikeId=${myUserBikeId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      const json = await res.json()
      const items = json.data.maintenanceItems

      expect(items.length).toBeGreaterThan(0)

      // 各項目の構造を確認
      for (const item of items) {
        expect(item).toHaveProperty('id')
        expect(item).toHaveProperty('type')
        expect(item).toHaveProperty('category')
        expect(item).toHaveProperty('typeName')
        expect(item).toHaveProperty('categoryName')
        expect(item).toHaveProperty('recommendedMileageInterval')
        expect(item).toHaveProperty('recommendedPeriodMonths')
        expect(item).toHaveProperty('description')

        // 型の確認
        expect(typeof item.id).toBe('string')
        expect(typeof item.type).toBe('string')
        expect(typeof item.category).toBe('string')
        expect(typeof item.typeName).toBe('string')
        expect(typeof item.categoryName).toBe('string')
        expect(
          typeof item.recommendedMileageInterval === 'number' ||
            item.recommendedMileageInterval === null
        ).toBe(true)
        expect(
          typeof item.recommendedPeriodMonths === 'number' ||
            item.recommendedPeriodMonths === null
        ).toBe(true)
        expect(
          typeof item.description === 'string' || item.description === undefined
        ).toBe(true)

        // idの形式を確認（userBikeId_maintenanceType）
        expect(item.id).toMatch(new RegExp(`^${userBikeId}_[A-Z_]+$`))
      }
    })

    test('メンテナンス項目にカテゴリが正しく設定されている', async () => {
      const res = await app.request(
        `/api/v1/maintenance/items?myUserBikeId=${myUserBikeId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      const json = await res.json()
      const items = json.data.maintenanceItems as Array<{ category: string }>

      const categories = new Set(items.map((item) => item.category))
      expect(categories.has('BRAKE')).toBe(true)
      expect(categories.has('ENGINE')).toBe(true)
      expect(categories.has('TRANSMISSION')).toBe(true)
      expect(categories.has('TIRE')).toBe(true)
      expect(categories.has('ELECTRIC')).toBe(true)
      expect(categories.has('INSPECTION')).toBe(true)
      expect(categories.has('INSURANCE')).toBe(false) // 保険は含まれない
    })

    test('特定のメンテナンス項目が含まれている', async () => {
      const res = await app.request(
        `/api/v1/maintenance/items?myUserBikeId=${myUserBikeId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      const json = await res.json()
      const items = json.data.maintenanceItems as Array<{ type: string }>

      const types = items.map((item) => item.type)

      // 主要なメンテナンス項目が含まれているか確認
      expect(types).toContain('ENGINE_OIL')
      expect(types).toContain('BRAKE_FLUID')
      expect(types).toContain('FRONT_TIRE')
      expect(types).toContain('REAR_TIRE')
      expect(types).toContain('BATTERY')
      expect(types).toContain('DRIVE_CHAIN')
    })
  })

  describe('PUT/DELETE /api/v1/user-bike/bike/:myUserBikeId/maintenance-settings/:maintenanceType', () => {
    let token: string
    let myUserBikeId: string
    let userBikeId: string

    const settingUrl = (bikeId: string, type: string) =>
      `/api/v1/user-bike/bike/${bikeId}/maintenance-settings/${type}`

    const putSetting = (
      accessToken: string,
      bikeId: string,
      type: string,
      body: unknown
    ) =>
      app.request(settingUrl(bikeId, type), {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      })

    const getItems = async (accessToken: string, bikeId: string) => {
      const res = await app.request(
        `/api/v1/maintenance/items?myUserBikeId=${bikeId}`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      )
      const json = await res.json()
      return json.data.maintenanceItems as Array<{
        type: string
        recommendedMileageInterval: number | null
        recommendedPeriodMonths: number | null
        defaultRecommendedMileageInterval: number | null
        defaultRecommendedPeriodMonths: number | null
        isEnabled: boolean
        isCustomized: boolean
      }>
    }

    const validBody = {
      recommendedMileageInterval: 5000,
      recommendedPeriodMonths: 12,
      isEnabled: true,
    }

    beforeEach(async () => {
      const user = await createTestUser()
      token = user.token
      const bike = await createTestUserBike(token, {
        displacement: 400,
        nickname: '設定用バイク',
        totalMileage: 10000,
      })
      myUserBikeId = bike.myUserBikeId
      userBikeId = bike.userBikeId
    })

    test('Authorizationヘッダーが未指定の場合にエラーとなる', async () => {
      await testAuthRequired(settingUrl(myUserBikeId, 'ENGINE_OIL'), 'PUT')
      await testAuthRequired(settingUrl(myUserBikeId, 'ENGINE_OIL'), 'DELETE')
    })

    test('PUTで設定した値が項目一覧に反映され、既定値と区別できる', async () => {
      const res = await putSetting(token, myUserBikeId, 'ENGINE_OIL', {
        recommendedMileageInterval: 5000,
        recommendedPeriodMonths: null,
        isEnabled: false,
      })

      const json = await res.json()
      expect(res.status).toBe(200)
      expect(json.status).toBe('success')
      expect(json.data.maintenanceItem).toMatchObject({
        id: `${userBikeId}_ENGINE_OIL`,
        type: 'ENGINE_OIL',
        recommendedMileageInterval: 5000,
        recommendedPeriodMonths: null,
        defaultRecommendedMileageInterval: 3000,
        defaultRecommendedPeriodMonths: 6,
        isEnabled: false,
        isCustomized: true,
      })

      const items = await getItems(token, myUserBikeId)
      expect(items).toHaveLength(MAINTENANCE_ITEMS_MASTER.length)
      expect(items.find((i) => i.type === 'ENGINE_OIL')).toMatchObject({
        recommendedMileageInterval: 5000,
        recommendedPeriodMonths: null,
        isEnabled: false,
        isCustomized: true,
      })
      const others = items.filter((i) => i.type !== 'ENGINE_OIL')
      expect(others.every((i) => !i.isCustomized && i.isEnabled)).toBe(true)
    })

    test('PUTを繰り返すと上書きされる', async () => {
      await putSetting(token, myUserBikeId, 'ENGINE_OIL', validBody)
      const res = await putSetting(token, myUserBikeId, 'ENGINE_OIL', {
        ...validBody,
        recommendedMileageInterval: 4000,
      })

      expect(res.status).toBe(200)
      const items = await getItems(token, myUserBikeId)
      expect(
        items.find((i) => i.type === 'ENGINE_OIL')?.recommendedMileageInterval
      ).toBe(4000)
    })

    test('設定は他のバイクに影響しない', async () => {
      await putSetting(token, myUserBikeId, 'ENGINE_OIL', validBody)
      const other = await createTestUserBike(token, {
        displacement: 250,
        nickname: '別バイク',
      })

      const items = await getItems(token, other.myUserBikeId)
      expect(items.find((i) => i.type === 'ENGINE_OIL')?.isCustomized).toBe(
        false
      )
    })

    test('DELETEで既定値に戻る', async () => {
      await putSetting(token, myUserBikeId, 'ENGINE_OIL', {
        ...validBody,
        isEnabled: false,
      })

      const res = await app.request(settingUrl(myUserBikeId, 'ENGINE_OIL'), {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })

      const json = await res.json()
      expect(res.status).toBe(200)
      expect(json.data.maintenanceItem).toMatchObject({
        type: 'ENGINE_OIL',
        recommendedMileageInterval: 3000,
        recommendedPeriodMonths: 6,
        isEnabled: true,
        isCustomized: false,
      })

      const items = await getItems(token, myUserBikeId)
      expect(items.find((i) => i.type === 'ENGINE_OIL')?.isCustomized).toBe(
        false
      )
    })

    test('設定がない項目をDELETEしても成功する', async () => {
      const res = await app.request(settingUrl(myUserBikeId, 'ENGINE_OIL'), {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })

      expect(res.status).toBe(200)
    })

    test('他人のバイクのPUT/DELETEは404となり、設定は変わらない', async () => {
      const otherUser = await createTestUser()

      const putRes = await putSetting(
        otherUser.token,
        myUserBikeId,
        'ENGINE_OIL',
        validBody
      )
      expect(putRes.status).toBe(404)
      expect404Error(await putRes.json())

      const deleteRes = await app.request(
        settingUrl(myUserBikeId, 'ENGINE_OIL'),
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${otherUser.token}` },
        }
      )
      expect(deleteRes.status).toBe(404)

      const items = await getItems(token, myUserBikeId)
      expect(items.every((i) => !i.isCustomized)).toBe(true)
    })

    test.each([
      ['走行距離が下限未満', { recommendedMileageInterval: 99 }],
      ['走行距離が上限超過', { recommendedMileageInterval: 100001 }],
      ['走行距離が小数', { recommendedMileageInterval: 500.5 }],
      ['期間が下限未満', { recommendedPeriodMonths: 0 }],
      ['期間が上限超過', { recommendedPeriodMonths: 121 }],
      ['isEnabledが真偽値でない', { isEnabled: 'yes' }],
    ])('範囲外・不正な値は400となる（%s）', async (_label, override) => {
      const res = await putSetting(token, myUserBikeId, 'ENGINE_OIL', {
        ...validBody,
        ...override,
      })

      expect(res.status).toBe(400)
      expectValidationError(await res.json())
    })

    test('項目が欠けている場合は400となる', async () => {
      const res = await putSetting(token, myUserBikeId, 'ENGINE_OIL', {
        recommendedMileageInterval: 5000,
      })

      expect(res.status).toBe(400)
      expectValidationError(await res.json())
    })

    test('不正なメンテナンス種別は400となる', async () => {
      const putRes = await putSetting(
        token,
        myUserBikeId,
        'UNKNOWN_TYPE',
        validBody
      )
      expect(putRes.status).toBe(400)
      expectValidationError(await putRes.json())

      const deleteRes = await app.request(
        settingUrl(myUserBikeId, 'UNKNOWN_TYPE'),
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }
      )
      expect(deleteRes.status).toBe(400)
    })

    test('ゲストはPUT/DELETEとも403となる', async () => {
      const guest = await createGuestUser()
      const bike = await createTestUserBike(guest.token, {
        displacement: 400,
        nickname: 'ゲストバイク',
      })

      const putRes = await putSetting(
        guest.token,
        bike.myUserBikeId,
        'ENGINE_OIL',
        validBody
      )
      const putJson = await putRes.json()
      expect(putRes.status).toBe(403)
      expect(putJson.errorCode).toBe('FORBIDDEN')
      expect(putJson.message).toBe('点検間隔の設定は本登録すると利用できます')

      const deleteRes = await app.request(
        settingUrl(bike.myUserBikeId, 'ENGINE_OIL'),
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${guest.token}` },
        }
      )
      expect(deleteRes.status).toBe(403)
    })
  })
})
