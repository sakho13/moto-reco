import { beforeEach, describe, expect, test } from 'vitest'
import { DEFAULT_NOTIFICATION_SETTING } from '@repo/shared-types'
import {
  createGuestUser,
  createTestUser,
  testAuthRequired,
} from '../../helpers/authHelper'
import { expectValidationError } from '../../helpers/validationHelper'
import { app } from '@/lib/api/server/app'

const URL = '/api/v1/user/notification-settings'

const getSetting = (accessToken: string) =>
  app.request(URL, { headers: { Authorization: `Bearer ${accessToken}` } })

const putSetting = (accessToken: string, body: unknown) =>
  app.request(URL, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })

const validBody = {
  maintenanceReminder: {
    inApp: false,
    email: true,
    mileageBefore: 1000,
    daysBefore: 30,
  },
}

describe('Notification Settings API Endpoints', () => {
  describe('GET/PUT /api/v1/user/notification-settings', () => {
    let token: string

    beforeEach(async () => {
      const user = await createTestUser()
      token = user.token
    })

    test('Authorizationヘッダーが未指定の場合にエラーとなる', async () => {
      await testAuthRequired(URL, 'GET')
      await testAuthRequired(URL, 'PUT', validBody)
    })

    test('保存していない場合は既定値を返す', async () => {
      const res = await getSetting(token)

      const json = await res.json()
      expect(res.status).toBe(200)
      expect(json).toEqual({
        status: 'success',
        data: { notificationSetting: DEFAULT_NOTIFICATION_SETTING },
        message: '通知設定取得成功',
      })
    })

    test('PUTで保存した値を返し、再取得しても同じ値になる', async () => {
      const res = await putSetting(token, validBody)

      const json = await res.json()
      expect(res.status).toBe(200)
      expect(json).toEqual({
        status: 'success',
        data: { notificationSetting: validBody },
        message: '通知設定更新成功',
      })

      const getJson = await (await getSetting(token)).json()
      expect(getJson.data.notificationSetting).toEqual(validBody)
    })

    test('PUTを繰り返すと上書きされる', async () => {
      await putSetting(token, validBody)
      const updated = {
        maintenanceReminder: {
          inApp: true,
          email: false,
          mileageBefore: 5000,
          daysBefore: 1,
        },
      }

      const res = await putSetting(token, updated)

      expect(res.status).toBe(200)
      expect((await res.json()).data.notificationSetting).toEqual(updated)
      const getJson = await (await getSetting(token)).json()
      expect(getJson.data.notificationSetting).toEqual(updated)
    })

    test('設定は他のユーザーに影響しない', async () => {
      await putSetting(token, validBody)
      const otherUser = await createTestUser()

      const json = await (await getSetting(otherUser.token)).json()
      expect(json.data.notificationSetting).toEqual(
        DEFAULT_NOTIFICATION_SETTING
      )
    })

    test.each([
      ['何km前が下限未満', { mileageBefore: 0 }],
      ['何km前が上限超過', { mileageBefore: 5100 }],
      ['何km前が100km単位でない', { mileageBefore: 550 }],
      ['何km前が小数', { mileageBefore: 500.5 }],
      ['何km前が文字列', { mileageBefore: '500' }],
      ['何日前が下限未満', { daysBefore: 0 }],
      ['何日前が上限超過', { daysBefore: 61 }],
      ['何日前が小数', { daysBefore: 1.5 }],
      ['inAppが真偽値でない', { inApp: 'yes' }],
      ['emailがnull', { email: null }],
    ])('範囲外・不正な値は400となる（%s）', async (_label, override) => {
      const res = await putSetting(token, {
        maintenanceReminder: { ...validBody.maintenanceReminder, ...override },
      })

      expect(res.status).toBe(400)
      expectValidationError(await res.json())
    })

    test('刻み違いのエラーは項目と理由を返す', async () => {
      const res = await putSetting(token, {
        maintenanceReminder: {
          ...validBody.maintenanceReminder,
          mileageBefore: 550,
        },
      })

      const json = await res.json()
      expect(res.status).toBe(400)
      expect(json.details).toEqual([
        {
          field: 'maintenanceReminder.mileageBefore',
          message: '何km前は100km単位で入力してください',
        },
      ])
    })

    test('項目が欠けている場合は400となる', async () => {
      const missingField = await putSetting(token, {
        maintenanceReminder: { inApp: true, email: true, mileageBefore: 500 },
      })
      expect(missingField.status).toBe(400)
      expectValidationError(await missingField.json())

      const missingGroup = await putSetting(token, {})
      expect(missingGroup.status).toBe(400)
      expectValidationError(await missingGroup.json())
    })

    test('400のときは保存されない', async () => {
      await putSetting(token, {
        maintenanceReminder: {
          ...validBody.maintenanceReminder,
          daysBefore: 61,
        },
      })

      const json = await (await getSetting(token)).json()
      expect(json.data.notificationSetting).toEqual(
        DEFAULT_NOTIFICATION_SETTING
      )
    })

    test('ゲストはGETで既定値を受け取り、PUTは403となる', async () => {
      const guest = await createGuestUser()

      const getRes = await getSetting(guest.token)
      expect(getRes.status).toBe(200)
      expect((await getRes.json()).data.notificationSetting).toEqual(
        DEFAULT_NOTIFICATION_SETTING
      )

      const putRes = await putSetting(guest.token, validBody)
      const putJson = await putRes.json()
      expect(putRes.status).toBe(403)
      expect(putJson.errorCode).toBe('FORBIDDEN')
      expect(putJson.message).toBe(
        'メンテナンスの通知は本登録すると利用できます'
      )

      const afterJson = await (await getSetting(guest.token)).json()
      expect(afterJson.data.notificationSetting).toEqual(
        DEFAULT_NOTIFICATION_SETTING
      )
    })
  })
})
