import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { prisma } from '@repo/database'
import { UnsubscribeTokenService } from '@repo/email'
import { DEFAULT_NOTIFICATION_SETTING } from '@repo/shared-types'
import { app } from '@/lib/api/server/app'
import {
  createGuestUser,
  createTestUser,
  testAuthRequired,
} from '../../helpers/authHelper'
import { expectValidationError } from '../../helpers/validationHelper'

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

/** validBody を保存したあとの設定（保険の満了通知は既定値のまま） */
const savedValidSetting = {
  ...DEFAULT_NOTIFICATION_SETTING,
  ...validBody,
}

const validInsuranceBody = {
  insuranceReminder: { inApp: true, email: false, daysBefore: 60 },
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
        data: { notificationSetting: savedValidSetting },
        message: '通知設定更新成功',
      })

      const getJson = await (await getSetting(token)).json()
      expect(getJson.data.notificationSetting).toEqual(savedValidSetting)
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
      const expected = { ...DEFAULT_NOTIFICATION_SETTING, ...updated }

      expect(res.status).toBe(200)
      expect((await res.json()).data.notificationSetting).toEqual(expected)
      const getJson = await (await getSetting(token)).json()
      expect(getJson.data.notificationSetting).toEqual(expected)
    })

    test('保険の満了通知だけを保存すると、メンテナンス通知の設定は変わらない', async () => {
      await putSetting(token, validBody)

      const res = await putSetting(token, validInsuranceBody)

      expect(res.status).toBe(200)
      const expected = { ...validBody, ...validInsuranceBody }
      expect((await res.json()).data.notificationSetting).toEqual(expected)
      const getJson = await (await getSetting(token)).json()
      expect(getJson.data.notificationSetting).toEqual(expected)
    })

    test('メンテナンス通知だけを保存すると、保険の満了通知の設定は変わらない', async () => {
      await putSetting(token, validInsuranceBody)

      const res = await putSetting(token, validBody)

      expect((await res.json()).data.notificationSetting).toEqual({
        ...validBody,
        ...validInsuranceBody,
      })
    })

    test('保存していないユーザーが保険の満了通知だけを保存すると、メンテナンス通知は既定値になる', async () => {
      const res = await putSetting(token, validInsuranceBody)

      expect((await res.json()).data.notificationSetting).toEqual({
        ...DEFAULT_NOTIFICATION_SETTING,
        ...validInsuranceBody,
      })
    })

    test.each([
      ['何日前が下限未満', { daysBefore: 6 }, '何日前は7日以上にしてください'],
      [
        '何日前が上限超過',
        { daysBefore: 91 },
        '何日前は90日以下にしてください',
      ],
      ['何日前が小数', { daysBefore: 30.5 }, '何日前は整数で入力してください'],
      [
        'inAppが真偽値でない',
        { inApp: 'yes' },
        'アプリ内で知らせるかは真偽値で指定してください',
      ],
    ])(
      '保険の満了通知の範囲外・不正な値は400となる（%s）',
      async (_label, override, message) => {
        const res = await putSetting(token, {
          insuranceReminder: {
            ...validInsuranceBody.insuranceReminder,
            ...override,
          },
        })

        const json = await res.json()
        expect(res.status).toBe(400)
        expectValidationError(json)
        expect(json.details[0].message).toBe(message)
      }
    )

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
      expect(putJson.message).toBe('通知は本登録すると利用できます')

      const afterJson = await (await getSetting(guest.token)).json()
      expect(afterJson.data.notificationSetting).toEqual(
        DEFAULT_NOTIFICATION_SETTING
      )
    })
  })

  describe('POST /api/v1/user/notification-settings/unsubscribe', () => {
    const issueToken = (
      userId: string,
      kind: 'maintenance' | 'insurance' = 'maintenance'
    ) =>
      new UnsubscribeTokenService(process.env.EMAIL_UNSUBSCRIBE_SECRET).issue(
        userId,
        kind
      )

    const unsubscribe = (token: string, init: RequestInit = {}) =>
      app.request(`${URL}/unsubscribe?token=${encodeURIComponent(token)}`, {
        method: 'POST',
        ...init,
      })

    const unsubscribeInsurance = (token: string, kind = 'insurance') =>
      app.request(
        `${URL}/unsubscribe?token=${encodeURIComponent(token)}&kind=${kind}`,
        { method: 'POST' }
      )

    test('kind=insurance なら、保険の満了通知のメールだけをオフにする', async () => {
      const user = await createTestUser()
      await putSetting(user.token, validBody)

      const res = await unsubscribeInsurance(
        issueToken(user.userId, 'insurance')
      )

      expect(res.status).toBe(200)
      expect(await res.json()).toEqual({
        status: 'success',
        data: {},
        message: '保険の満了のお知らせメールを停止しました',
      })
      const json = await (await getSetting(user.token)).json()
      expect(json.data.notificationSetting).toEqual({
        ...savedValidSetting,
        insuranceReminder: {
          ...DEFAULT_NOTIFICATION_SETTING.insuranceReminder,
          email: false,
        },
      })
    })

    test('ほかの種類のトークンでは止められない', async () => {
      const user = await createTestUser()

      const withMaintenanceToken = await unsubscribeInsurance(
        issueToken(user.userId)
      )
      expect(withMaintenanceToken.status).toBe(400)
      const withInsuranceToken = await unsubscribe(
        issueToken(user.userId, 'insurance')
      )
      expect(withInsuranceToken.status).toBe(400)
      expect(await findSettingRow(user.userId)).toBeNull()
    })

    test('知らない kind は400となる', async () => {
      const user = await createTestUser()

      const res = await unsubscribeInsurance(issueToken(user.userId), 'touring')

      expect(res.status).toBe(400)
      expectValidationError(await res.json())
    })

    const findSettingRow = (userId: string) =>
      prisma.tUserNotificationSetting.findUnique({ where: { userId } })

    afterEach(() => {
      vi.unstubAllEnvs()
    })

    test('ログインせずに、保存済みの設定のうちメールだけをオフにする', async () => {
      const user = await createTestUser()
      await putSetting(user.token, validBody)

      const res = await unsubscribe(issueToken(user.userId))

      expect(res.status).toBe(200)
      expect(await res.json()).toEqual({
        status: 'success',
        data: {},
        message: 'メンテナンスのお知らせメールを停止しました',
      })
      const json = await (await getSetting(user.token)).json()
      expect(json.data.notificationSetting).toEqual({
        ...savedValidSetting,
        maintenanceReminder: { ...validBody.maintenanceReminder, email: false },
      })
    })

    test('設定を保存していないユーザーは、メール以外が既定値になる', async () => {
      const user = await createTestUser()

      const res = await unsubscribe(issueToken(user.userId))

      expect(res.status).toBe(200)
      const json = await (await getSetting(user.token)).json()
      expect(json.data.notificationSetting).toEqual({
        ...DEFAULT_NOTIFICATION_SETTING,
        maintenanceReminder: {
          ...DEFAULT_NOTIFICATION_SETTING.maintenanceReminder,
          email: false,
        },
      })
    })

    test('停止済みでも成功する', async () => {
      const user = await createTestUser()
      const token = issueToken(user.userId)

      expect((await unsubscribe(token)).status).toBe(200)
      expect((await unsubscribe(token)).status).toBe(200)
      expect(
        (await findSettingRow(user.userId))?.maintenanceReminderEmail
      ).toBe(false)
    })

    test('ほかのユーザーの設定は変わらない', async () => {
      const user = await createTestUser()
      const otherUser = await createTestUser()

      await unsubscribe(issueToken(user.userId))

      expect(await findSettingRow(otherUser.userId)).toBeNull()
    })

    test('メールソフトのワンクリック解除（フォーム形式の本文）で停止できる', async () => {
      const form = new FormData()
      form.set('List-Unsubscribe', 'One-Click')
      const bodies = [
        new URLSearchParams({ 'List-Unsubscribe': 'One-Click' }),
        form,
      ]

      for (const body of bodies) {
        const user = await createTestUser()

        const res = await unsubscribe(issueToken(user.userId), { body })

        expect(res.status).toBe(200)
        expect(
          (await findSettingRow(user.userId))?.maintenanceReminderEmail
        ).toBe(false)
      }
    })

    test('退会済みのユーザーも停止でき、復帰後に届かない', async () => {
      const user = await createTestUser()
      await app.request('/api/v1/user/auth/quit', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${user.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ quitReason: 'テスト退会理由' }),
      })

      const res = await unsubscribe(issueToken(user.userId))

      expect(res.status).toBe(200)
      expect(
        (await findSettingRow(user.userId))?.maintenanceReminderEmail
      ).toBe(false)
    })

    test('完全に削除されたユーザーは、何も保存せずに成功する', async () => {
      const res = await unsubscribe(issueToken('deleted-user'))

      expect(res.status).toBe(200)
      expect(await findSettingRow('deleted-user')).toBeNull()
    })

    test('署名が正しくないトークンは400となり、設定は変わらない', async () => {
      const user = await createTestUser()
      const otherUser = await createTestUser()
      const [encodedUserId] = issueToken(user.userId).split('.')
      const [, otherSignature] = issueToken(otherUser.userId).split('.')

      const res = await unsubscribe(`${encodedUserId}.${otherSignature}`)

      expect(res.status).toBe(400)
      expect((await res.json()).errorCode).toBe('INVALID_REQUEST')
      expect(await findSettingRow(user.userId)).toBeNull()
    })

    test('トークンがない場合は400となる', async () => {
      const res = await app.request(`${URL}/unsubscribe`, { method: 'POST' })

      expect(res.status).toBe(400)
      expectValidationError(await res.json())
    })

    test('GETは設定を変えず、メールを止める画面へ移す', async () => {
      const user = await createTestUser()
      const token = issueToken(user.userId)

      const res = await app.request(`${URL}/unsubscribe?token=${token}`)

      expect(res.status).toBe(302)
      expect(res.headers.get('Location')).toBe(
        `/app/unsubscribe?token=${token}`
      )
      expect(await findSettingRow(user.userId)).toBeNull()
    })

    test('GETは kind を付けたまま、メールを止める画面へ移す', async () => {
      const user = await createTestUser()
      const token = issueToken(user.userId, 'insurance')

      const res = await app.request(
        `${URL}/unsubscribe?token=${token}&kind=insurance`
      )

      expect(res.status).toBe(302)
      expect(res.headers.get('Location')).toBe(
        `/app/unsubscribe?token=${token}&kind=insurance`
      )
    })

    test('シークレットが未設定なら500となり、設定は変わらない', async () => {
      const user = await createTestUser()
      const token = issueToken(user.userId)
      vi.stubEnv('EMAIL_UNSUBSCRIBE_SECRET', '')

      const res = await unsubscribe(token)

      expect(res.status).toBe(500)
      expect(JSON.stringify(await res.json())).not.toContain('SECRET')
      expect(await findSettingRow(user.userId)).toBeNull()
    })
  })
})
