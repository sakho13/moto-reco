import { afterEach, describe, expect, test, vi } from 'vitest'
import { prisma } from '@repo/database'
import { ResendEmailRepository } from '@repo/email'
import {
  createGuestUser,
  createTestUser,
  testAuthRequired,
} from '../../helpers/authHelper'
import { createRandomEmail } from '../../helpers/createRandomEmail'
import {
  handleAnonymousSignInByFirebase,
  handleRegisterByFirebase,
} from '../../helpers/firebaseTestToken'
import { createAdminUser } from '../../helpers/notificationHelper'
import { app } from '@/lib/api/server/app'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('User API Endpoints', () => {
  describe('PATCH /api/v1/user/profile', () => {
    test('Authorizationヘッダーが未指定の場合にエラーとなる', async () => {
      const res = await app.request('/api/v1/user/profile', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: '新しい名前',
        }),
      })

      const json = await res.json()
      expect(json).toEqual({
        status: 'error',
        errorCode: 'AUTH_FAILED',
        message: expect.any(String),
      })
      expect(res.status).toBe(401)
    })

    test('ユーザ名が空文字でエラーとなる', async () => {
      const email = createRandomEmail()
      const credential = await handleRegisterByFirebase(email, 'password')
      const token = await credential.user.getIdToken()
      const registeredRes = await app.request('/api/v1/user/auth/register', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: 'test_ユーザ名が空文字でエラーとなる',
        }),
      })
      expect(registeredRes.status).toBe(201)

      const res = await app.request('/api/v1/user/profile', {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: '',
        }),
      })

      const json = await res.json()
      expect(json).toEqual({
        status: 'error',
        errorCode: 'VALIDATION_ERROR',
        message: expect.any(String),
        details: [
          {
            field: 'name',
            message: expect.any(String),
          },
        ],
      })
      expect(res.status).toBe(400)
    })

    test('ユーザ名が50文字を超える場合にエラーとなる', async () => {
      const email = createRandomEmail()
      const credential = await handleRegisterByFirebase(email, 'password')
      const token = await credential.user.getIdToken()
      const registeredRes = await app.request('/api/v1/user/auth/register', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: 'test_ユーザ名が50文字を超える場合にエラーとなる',
        }),
      })
      expect(registeredRes.status).toBe(201)

      const res = await app.request('/api/v1/user/profile', {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: 'a'.repeat(51),
        }),
      })

      const json = await res.json()
      expect(json).toEqual({
        status: 'error',
        errorCode: 'VALIDATION_ERROR',
        message: expect.any(String),
        details: [
          {
            field: 'name',
            message: expect.any(String),
          },
        ],
      })
      expect(res.status).toBe(400)
    })

    test('フィールドが1つも指定されない場合にエラーとなる', async () => {
      const email = createRandomEmail()
      const credential = await handleRegisterByFirebase(email, 'password')
      const token = await credential.user.getIdToken()
      await app.request('/api/v1/user/auth/register', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: 'test_フィールドが1つも指定されない場合にエラーとなる',
        }),
      })

      const res = await app.request('/api/v1/user/profile', {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      })

      const json = await res.json()
      expect(json).toMatchObject({
        status: 'error',
        errorCode: 'VALIDATION_ERROR',
        message: expect.any(String),
      })
      expect(res.status).toBe(400)
    })

    test('ユーザ名のみ更新できる', async () => {
      const email = createRandomEmail()
      const credential = await handleRegisterByFirebase(email, 'password')
      const token = await credential.user.getIdToken()
      const registeredRes = await app.request('/api/v1/user/auth/register', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: 'test_ユーザ名のみ更新できる',
        }),
      })
      expect(registeredRes.status).toBe(201)

      const res = await app.request('/api/v1/user/profile', {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: '更新後の名前',
        }),
      })

      const json = await res.json()
      expect(json).toEqual({
        status: 'success',
        data: {
          userId: expect.any(String),
          name: '更新後の名前',
          notificationEmail: expect.any(String),
          pendingNotificationEmail: null,
          role: expect.any(String),
          plan: expect.any(String),
        },
        message: expect.any(String),
      })
      expect(res.status).toBe(200)
    })
  })

  describe('使い方の案内', () => {
    const getGuideTour = (token: string) =>
      app.request('/api/v1/user/guide-tour', {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      })

    const dismissGuideTour = (token: string) =>
      app.request('/api/v1/user/guide-tour/dismiss', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      })

    test('GET はAuthorizationヘッダーが未指定の場合にエラーとなる', async () => {
      await testAuthRequired('/api/v1/user/guide-tour', 'GET')
    })

    test('POST はAuthorizationヘッダーが未指定の場合にエラーとなる', async () => {
      await testAuthRequired('/api/v1/user/guide-tour/dismiss', 'POST')
    })

    test('登録直後は案内を閉じた日時が null になる', async () => {
      const { token } = await createTestUser()

      const res = await getGuideTour(token)

      const json = await res.json()
      expect(res.status).toBe(200)
      expect(json).toEqual({
        status: 'success',
        data: { dismissedAt: null },
        message: expect.any(String),
      })
    })

    test('案内を閉じた日時を記録し、取得できる', async () => {
      const { token } = await createTestUser()

      const res = await dismissGuideTour(token)

      const json = await res.json()
      expect(res.status).toBe(200)
      expect(json).toEqual({
        status: 'success',
        data: { dismissedAt: expect.any(String) },
        message: expect.any(String),
      })

      const getJson = await (await getGuideTour(token)).json()
      expect(getJson.data.dismissedAt).toBe(json.data.dismissedAt)
    })

    test('2回目以降は最初に記録した日時を返す', async () => {
      const { token } = await createTestUser()

      const firstJson = await (await dismissGuideTour(token)).json()
      const second = await dismissGuideTour(token)
      const secondJson = await second.json()

      expect(second.status).toBe(200)
      expect(secondJson.data.dismissedAt).toBe(firstJson.data.dismissedAt)
    })

    test('ゲストユーザーも案内を閉じた日時を記録できる', async () => {
      const { token } = await createGuestUser()

      const res = await dismissGuideTour(token)

      const json = await res.json()
      expect(res.status).toBe(200)
      expect(json.data.dismissedAt).toEqual(expect.any(String))
    })
  })

  describe('通知メールアドレスの変更（所有確認）', () => {
    const patchProfile = (token: string, body: Record<string, unknown>) =>
      app.request('/api/v1/user/profile', {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      })

    const verify = (token: string) =>
      app.request('/api/v1/user/notification-email/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      })

    const getProfile = async (token: string) => {
      const res = await app.request('/api/v1/user/profile', {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      })
      return (await res.json()).data as {
        notificationEmail: string | null
        pendingNotificationEmail: string | null
      }
    }

    /** 送信された確認メール本文から確認トークンを取り出す */
    const extractToken = (html: string): string => {
      const match = html.match(/verify-notification-email\?token=([^"&]+)/)
      if (!match?.[1]) throw new Error('確認トークンが見つかりません')
      return decodeURIComponent(match[1])
    }

    test('新しいアドレスは即時反映されず、表示名を含まない確認メールが送信される', async () => {
      const { token } = await createTestUser()
      const before = await getProfile(token)
      const sendSpy = vi
        .spyOn(ResendEmailRepository.prototype, 'send')
        .mockResolvedValue()
      const newEmail = createRandomEmail()

      const res = await patchProfile(token, {
        name: '<a href="https://evil.example">悪意ある名前</a>',
        notificationEmail: newEmail,
      })
      const json = await res.json()

      expect(res.status).toBe(200)
      expect(json.data.notificationEmail).toBe(before.notificationEmail)
      expect(json.data.pendingNotificationEmail).toBe(newEmail)
      expect(sendSpy).toHaveBeenCalledTimes(1)
      const sent = sendSpy.mock.calls[0]![0]
      expect(sent.to).toBe(newEmail)
      expect(sent.html).not.toContain('悪意ある名前')
      expect(sent.html).not.toContain('evil.example')
    })

    test('確認リンクのトークンで通知メールアドレスが確定し、トークンは再利用できない', async () => {
      const { token } = await createTestUser()
      const sendSpy = vi
        .spyOn(ResendEmailRepository.prototype, 'send')
        .mockResolvedValue()
      const newEmail = createRandomEmail()
      await patchProfile(token, { notificationEmail: newEmail })
      const verifyToken = extractToken(sendSpy.mock.calls[0]![0].html)

      const res = await verify(verifyToken)
      const json = await res.json()
      expect(res.status).toBe(200)
      expect(json.data.notificationEmail).toBe(newEmail)

      const profile = await getProfile(token)
      expect(profile.notificationEmail).toBe(newEmail)
      expect(profile.pendingNotificationEmail).toBeNull()

      const reuse = await verify(verifyToken)
      expect(reuse.status).toBe(400)
    })

    test('後から別のアドレスへ変更を依頼すると、前の確認トークンは無効になる', async () => {
      const { token } = await createTestUser()
      const sendSpy = vi
        .spyOn(ResendEmailRepository.prototype, 'send')
        .mockResolvedValue()
      await patchProfile(token, { notificationEmail: createRandomEmail() })
      const firstToken = extractToken(sendSpy.mock.calls[0]![0].html)
      const secondEmail = createRandomEmail()
      await patchProfile(token, { notificationEmail: secondEmail })

      expect((await verify(firstToken)).status).toBe(400)
      expect((await getProfile(token)).pendingNotificationEmail).toBe(
        secondEmail
      )
    })

    test('通知メールアドレスを指定せずに名前だけ更新しても、確認待ちは取り消されない', async () => {
      const { token } = await createTestUser()
      vi.spyOn(ResendEmailRepository.prototype, 'send').mockResolvedValue()
      const newEmail = createRandomEmail()
      await patchProfile(token, { notificationEmail: newEmail })

      const res = await patchProfile(token, { name: '名前だけ変更' })
      const json = await res.json()

      expect(res.status).toBe(200)
      expect(json.data.pendingNotificationEmail).toBe(newEmail)
    })

    test('不正なトークンでは確認できない', async () => {
      const res = await verify('invalid-token')
      expect(res.status).toBe(400)
    })

    test('nullを指定すると確認なしで即時に解除される', async () => {
      const { token } = await createTestUser()
      const sendSpy = vi
        .spyOn(ResendEmailRepository.prototype, 'send')
        .mockResolvedValue()

      const res = await patchProfile(token, { notificationEmail: null })
      const json = await res.json()

      expect(res.status).toBe(200)
      expect(json.data.notificationEmail).toBeNull()
      expect(sendSpy).not.toHaveBeenCalled()
    })

    test('確認メールの送信回数が上限を超えると429となる', async () => {
      const { token } = await createTestUser()
      vi.spyOn(ResendEmailRepository.prototype, 'send').mockResolvedValue()

      for (let i = 0; i < 3; i++) {
        const res = await patchProfile(token, {
          notificationEmail: createRandomEmail(),
        })
        expect(res.status).toBe(200)
      }

      const res = await patchProfile(token, {
        name: 'レート制限後の名前',
        notificationEmail: createRandomEmail(),
      })
      const json = await res.json()
      expect(res.status).toBe(429)
      expect(json.errorCode).toBe('TOO_MANY_REQUESTS')
      // 上限超過時は名前も更新されない
      const profileRes = await app.request('/api/v1/user/profile', {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      })
      expect((await profileRes.json()).data.name).not.toBe('レート制限後の名前')
    })

    test('同時に変更を依頼しても送信回数の上限を超えない', async () => {
      const { token } = await createTestUser()
      const sendSpy = vi
        .spyOn(ResendEmailRepository.prototype, 'send')
        .mockResolvedValue()

      const results = await Promise.all(
        Array.from({ length: 10 }, () =>
          patchProfile(token, { notificationEmail: createRandomEmail() })
        )
      )
      const statuses = results.map((res) => res.status)

      expect(statuses.filter((status) => status === 200)).toHaveLength(3)
      expect(statuses.filter((status) => status === 429)).toHaveLength(7)
      expect(sendSpy).toHaveBeenCalledTimes(3)
    })

    test('ゲストアカウントは通知メールアドレスを設定できない', async () => {
      const { token } = await createGuestUser()
      const res = await patchProfile(token, {
        notificationEmail: createRandomEmail(),
      })
      expect(res.status).toBe(403)
    })
  })

  describe('POST /api/v1/user/auth/register', () => {
    test('Authorizationヘッダーが未指定の場合にエラーとなる', async () => {
      const res = await app.request('/api/v1/user/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: 'テストユーザー',
        }),
      })

      const json = await res.json()
      expect(json).toEqual({
        status: 'error',
        errorCode: 'AUTH_FAILED',
        message: expect.any(String),
      })
      expect(res.status).toBe(401)
    })

    test('新規ユーザー登録時にWelcomeメールを送信する', async () => {
      const sendSpy = vi
        .spyOn(ResendEmailRepository.prototype, 'send')
        .mockResolvedValue()

      const email = createRandomEmail()
      const credential = await handleRegisterByFirebase(email, 'password')
      const token = await credential.user.getIdToken()

      const res = await app.request('/api/v1/user/auth/register', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: 'Welcomeテストユーザー',
        }),
      })

      expect(res.status).toBe(201)
      expect(sendSpy).toHaveBeenCalledTimes(1)
      const sent = sendSpy.mock.calls[0]![0]
      expect(sent.to).toBe(email)
      expect(sent.html).not.toContain('verify-notification-email')
    })

    describe('メールアドレスが未確認の場合', () => {
      const registerUnverifiedUser = async () => {
        const email = createRandomEmail()
        const credential = await handleRegisterByFirebase(email, 'password', {
          emailVerified: false,
        })
        const token = await credential.user.getIdToken()
        const res = await app.request('/api/v1/user/auth/register', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ name: '<b>未確認ユーザー</b>' }),
        })
        return { email, token, res }
      }

      /** 送信された確認メール本文から確認トークンを取り出す */
      const extractVerificationToken = (html: string): string => {
        const match = html.match(/verify-notification-email\?token=([^"&]+)/)
        if (!match?.[1]) throw new Error('確認トークンが見つかりません')
        return decodeURIComponent(match[1])
      }

      test('登録はできるが通知メールアドレスは確定せず、確認待ちになる', async () => {
        vi.spyOn(ResendEmailRepository.prototype, 'send').mockResolvedValue()

        const { email, res } = await registerUnverifiedUser()
        const json = await res.json()

        expect(res.status).toBe(201)
        expect(json.data.notificationEmail).toBeNull()
        expect(json.data.pendingNotificationEmail).toBe(email)
      })

      test('Welcomeメールは送らず、表示名を含まない確認メールのみ送信する', async () => {
        const sendSpy = vi
          .spyOn(ResendEmailRepository.prototype, 'send')
          .mockResolvedValue()

        const { email } = await registerUnverifiedUser()

        expect(sendSpy).toHaveBeenCalledTimes(1)
        const sent = sendSpy.mock.calls[0]![0]
        expect(sent.to).toBe(email)
        expect(sent.html).toContain('verify-notification-email?token=')
        expect(sent.html).not.toContain('未確認ユーザー')
      })

      test('確認リンクのトークンで通知メールアドレスが確定する', async () => {
        const sendSpy = vi
          .spyOn(ResendEmailRepository.prototype, 'send')
          .mockResolvedValue()
        const { email, token } = await registerUnverifiedUser()
        const verifyToken = extractVerificationToken(
          sendSpy.mock.calls[0]![0].html
        )

        const verifyRes = await app.request(
          '/api/v1/user/notification-email/verify',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: verifyToken }),
          }
        )
        expect(verifyRes.status).toBe(200)

        const profileRes = await app.request('/api/v1/user/profile', {
          method: 'GET',
          headers: { Authorization: `Bearer ${token}` },
        })
        const profile = await profileRes.json()
        expect(profile.data.notificationEmail).toBe(email)
        expect(profile.data.pendingNotificationEmail).toBeNull()
      })

      test('同じトークンで再登録しても確認メールを再送しない（冪等性）', async () => {
        const sendSpy = vi
          .spyOn(ResendEmailRepository.prototype, 'send')
          .mockResolvedValue()
        const { email, token } = await registerUnverifiedUser()

        const res = await app.request('/api/v1/user/auth/register', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ name: '未確認ユーザー' }),
        })
        const json = await res.json()

        expect(res.status).toBe(201)
        expect(json.data.pendingNotificationEmail).toBe(email)
        expect(sendSpy).toHaveBeenCalledTimes(1)
      })
    })

    test('新規ユーザー登録ができる', async () => {
      const email = createRandomEmail()
      const credential = await handleRegisterByFirebase(email, 'password')
      const token = await credential.user.getIdToken()
      const res = await app.request('/api/v1/user/auth/register', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: 'テストユーザー',
        }),
      })

      const json = await res.json()
      expect(json).toEqual({
        status: 'success',
        data: {
          userId: expect.any(String),
          name: 'テストユーザー',
          notificationEmail: expect.any(String),
          pendingNotificationEmail: null,
          role: expect.any(String),
          plan: 'FREE',
        },
        message: expect.any(String),
      })
      expect(json.data.userId).not.toBe('')
      expect(res.status).toBe(201)
    })

    test('既存ユーザーの場合も201を返す（冪等性）', async () => {
      const email = createRandomEmail()
      const credential = await handleRegisterByFirebase(email, 'password')
      const token = await credential.user.getIdToken()

      // 1回目の登録
      const res1 = await app.request('/api/v1/user/auth/register', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: 'テストユーザー',
        }),
      })
      expect(res1.status).toBe(201)
      const json1 = await res1.json()

      // 2回目の登録（同じトークン）
      const res2 = await app.request('/api/v1/user/auth/register', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: '別の名前',
        }),
      })
      expect(res2.status).toBe(201)
      const json2 = await res2.json()

      // 同じユーザーIDが返却されることを確認（冪等性）
      expect(json1.data.userId).toBe(json2.data.userId)
      // 既存の名前が保持されることを確認
      expect(json2.data.name).toBe('テストユーザー')
    })

    test('匿名トークンでは通常登録できない', async () => {
      const credential = await handleAnonymousSignInByFirebase()
      const token = await credential.user.getIdToken()

      const res = await app.request('/api/v1/user/auth/register', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: 'テストユーザー',
        }),
      })

      const json = await res.json()
      expect(json).toMatchObject({
        status: 'error',
        errorCode: 'INVALID_REQUEST',
      })
      expect(res.status).toBe(400)
    })

    test('退会済みユーザーが再登録しようとするとUSER_QUITエラーとなる（500エラーにならない）', async () => {
      vi.spyOn(ResendEmailRepository.prototype, 'send').mockResolvedValue()

      const { token } = await createTestUser()

      await app.request('/api/v1/user/auth/quit', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ quitReason: 'テスト退会理由' }),
      })

      const res = await app.request('/api/v1/user/auth/register', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name: '再登録テストユーザー' }),
      })

      const json = await res.json()
      expect(json.status).toBe('error')
      expect(json.errorCode).toBe('USER_QUIT')
      expect(res.status).toBe(403)
    })
  })

  describe('退会済みユーザーの認証済みAPIアクセス', () => {
    test('退会済みユーザーが認証必須APIを呼び出すとUSER_QUITエラーとなる', async () => {
      vi.spyOn(ResendEmailRepository.prototype, 'send').mockResolvedValue()

      const { token } = await createTestUser()

      await app.request('/api/v1/user/auth/quit', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ quitReason: 'テスト退会理由' }),
      })

      const res = await app.request('/api/v1/user/profile', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      const json = await res.json()
      expect(json.status).toBe('error')
      expect(json.errorCode).toBe('USER_QUIT')
      expect(res.status).toBe(403)
    })
  })

  describe('POST /api/v1/user/auth/quit', () => {
    test('Authorizationヘッダーが未指定の場合にエラーとなる', async () => {
      await testAuthRequired('/api/v1/user/auth/quit', 'POST', {
        quitReason: 'テスト退会理由',
      })
    })

    test('退会理由が空文字でエラーとなる', async () => {
      const { token } = await createTestUser()
      const res = await app.request('/api/v1/user/auth/quit', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          quitReason: '',
        }),
      })

      const json = await res.json()
      expect(json).toEqual({
        status: 'error',
        errorCode: 'VALIDATION_ERROR',
        message: expect.any(String),
        details: [
          {
            field: 'quitReason',
            message: expect.any(String),
          },
        ],
      })
      expect(res.status).toBe(400)
    })

    test('GUESTロールは退会できない', async () => {
      const { token } = await createGuestUser()
      const res = await app.request('/api/v1/user/auth/quit', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ quitReason: 'テスト退会理由' }),
      })

      const json = await res.json()
      expect(json.status).toBe('error')
      expect(json.errorCode).toBe('FORBIDDEN')
      expect(res.status).toBe(403)
    })

    test('ADMINロールは退会できない', async () => {
      const { token, userId } = await createTestUser()
      await createAdminUser(token, userId)

      const res = await app.request('/api/v1/user/auth/quit', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ quitReason: 'テスト退会理由' }),
      })

      const json = await res.json()
      expect(json.status).toBe('error')
      expect(json.errorCode).toBe('FORBIDDEN')
      expect(res.status).toBe(403)
    })

    test('退会処理が完了し復帰案内メールが送信される（レスポンスに復帰トークンが含まれる）', async () => {
      const { token, userId } = await createTestUser()

      // createTestUser内の登録処理で送られるWelcomeメールを除外するため、
      // 退会APIを呼ぶ直前にspyを仕込む
      const sendSpy = vi
        .spyOn(ResendEmailRepository.prototype, 'send')
        .mockResolvedValue()

      const quitReason = 'テスト退会理由'
      const res = await app.request('/api/v1/user/auth/quit', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          quitReason,
        }),
      })

      const json = await res.json()
      // 復帰用トークンはレスポンスに含めず、案内メールでのみ届ける
      expect(json).toEqual({
        status: 'success',
        data: {},
        message: expect.any(String),
      })
      expect(JSON.stringify(json)).not.toContain('recoveryToken')
      expect(res.status).toBe(200)
      expect(sendSpy).toHaveBeenCalledTimes(1)

      const quitRecord = await prisma.tUserQuit.findUnique({
        where: { userId },
      })
      expect(quitRecord).not.toBeNull()
      expect(quitRecord?.quitReason).toBe(quitReason)
      expect(quitRecord?.status).toBe('QUIT')
      expect(quitRecord?.recoveryTokenHash).toEqual(expect.any(String))
      expect(quitRecord?.purgeAt.getTime()).toBeGreaterThan(
        quitRecord!.quitAt.getTime()
      )

      const userRecord = await prisma.mUser.findUnique({
        where: { id: userId },
        select: { status: true },
      })
      expect(userRecord?.status).toBe('INACTIVE')

      const authProviders = await prisma.mAuthProvider.findMany({
        where: { userId },
        select: { isActive: true },
      })
      expect(authProviders.length).toBeGreaterThan(0)
      expect(
        authProviders.every((provider) => provider.isActive === false)
      ).toBe(true)
    })
  })

  describe('POST /api/v1/user/auth/recover', () => {
    /** 退会メールのHTML本文から復帰用の平文トークンを抽出する */
    const extractRecoveryToken = (html: string): string => {
      const match = html.match(/token=([^"&]+)/)
      const token = match?.[1]
      if (!token) throw new Error('復帰トークンが見つかりませんでした')
      return token
    }

    test('tokenが空文字でエラーとなる', async () => {
      const res = await app.request('/api/v1/user/auth/recover', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ token: '' }),
      })

      const json = await res.json()
      expect(json.status).toBe('error')
      expect(json.errorCode).toBe('VALIDATION_ERROR')
      expect(res.status).toBe(400)
    })

    test('Authorizationヘッダーが無くても呼び出せる（公開エンドポイント）', async () => {
      const res = await app.request('/api/v1/user/auth/recover', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ token: 'invalid-token' }),
      })

      const json = await res.json()
      // 認証エラーではなく、トークン不正のエラーになること
      expect(json.errorCode).not.toBe('AUTH_FAILED')
      expect(json.errorCode).toBe('NOT_FOUND')
      expect(res.status).toBe(404)
    })

    test('復帰処理が完了しユーザーが有効化される（ワンタイム化される）', async () => {
      const { token, userId } = await createTestUser()

      // createTestUser内の登録処理で送られるWelcomeメールを除外するため、
      // 退会APIを呼ぶ直前にspyを仕込む
      const sendSpy = vi
        .spyOn(ResendEmailRepository.prototype, 'send')
        .mockResolvedValue()

      const quitReason = 'テスト退会理由'
      await app.request('/api/v1/user/auth/quit', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          quitReason,
        }),
      })

      expect(sendSpy).toHaveBeenCalledTimes(1)
      const sentHtml = sendSpy.mock.calls[0]![0].html
      const recoveryToken = extractRecoveryToken(sentHtml)

      const res = await app.request('/api/v1/user/auth/recover', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          token: recoveryToken,
        }),
      })

      const json = await res.json()
      expect(json).toEqual({
        status: 'success',
        data: {},
        message: expect.any(String),
      })
      expect(res.status).toBe(200)

      const quitRecord = await prisma.tUserQuit.findUnique({
        where: { userId },
      })
      expect(quitRecord).not.toBeNull()
      expect(quitRecord?.status).toBe('RECOVERED')

      const userRecord = await prisma.mUser.findUnique({
        where: { id: userId },
        select: { status: true },
      })
      expect(userRecord?.status).toBe('ACTIVE')

      const authProviders = await prisma.mAuthProvider.findMany({
        where: { userId },
        select: { isActive: true },
      })
      expect(authProviders.length).toBeGreaterThan(0)
      expect(
        authProviders.every((provider) => provider.isActive === true)
      ).toBe(true)

      // ワンタイム化: 同じトークンで再度復帰しようとするとエラーになる
      const secondRes = await app.request('/api/v1/user/auth/recover', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          token: recoveryToken,
        }),
      })
      const secondJson = await secondRes.json()
      expect(secondJson.status).toBe('error')
      expect(secondJson.errorCode).toBe('INVALID_REQUEST')
      expect(secondRes.status).toBe(400)
    })

    test('復帰済みユーザーが再度退会できる（TUserQuitレコードが上書きされる）', async () => {
      const { token, userId } = await createTestUser()

      const sendSpy = vi
        .spyOn(ResendEmailRepository.prototype, 'send')
        .mockResolvedValue()

      await app.request('/api/v1/user/auth/quit', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ quitReason: '最初の退会理由' }),
      })

      const firstRecoveryToken = extractRecoveryToken(
        sendSpy.mock.calls[0]![0].html
      )
      await app.request('/api/v1/user/auth/recover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: firstRecoveryToken }),
      })

      const res = await app.request('/api/v1/user/auth/quit', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ quitReason: '2回目の退会理由' }),
      })

      const json = await res.json()
      expect(json.status).toBe('success')
      expect(res.status).toBe(200)

      const quitRecord = await prisma.tUserQuit.findUnique({
        where: { userId },
      })
      expect(quitRecord?.status).toBe('QUIT')
      expect(quitRecord?.quitReason).toBe('2回目の退会理由')

      const userRecord = await prisma.mUser.findUnique({
        where: { id: userId },
        select: { status: true },
      })
      expect(userRecord?.status).toBe('INACTIVE')
    })

    test('猶予期間(purgeAt)を過ぎている場合は復帰できない', async () => {
      const { token, userId } = await createTestUser()

      // createTestUser内の登録処理で送られるWelcomeメールを除外するため、
      // 退会APIを呼ぶ直前にspyを仕込む
      const sendSpy = vi
        .spyOn(ResendEmailRepository.prototype, 'send')
        .mockResolvedValue()

      await app.request('/api/v1/user/auth/quit', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ quitReason: 'テスト退会理由' }),
      })

      const sentHtml = sendSpy.mock.calls[0]![0].html
      const recoveryToken = extractRecoveryToken(sentHtml)

      // 猶予期間を過去日時に書き換えて期限切れ状態を再現する
      await prisma.tUserQuit.update({
        where: { userId },
        data: { purgeAt: new Date('2000-01-01T00:00:00Z') },
      })

      const res = await app.request('/api/v1/user/auth/recover', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ token: recoveryToken }),
      })

      const json = await res.json()
      expect(json.status).toBe('error')
      expect(json.errorCode).toBe('INVALID_REQUEST')
      expect(res.status).toBe(400)
    })
  })

  describe('廃止したユーザー公開機能のエンドポイント', () => {
    test.each([
      ['GET', '/api/v1/user/dummy-id/page'],
      ['POST', '/api/v1/user/dummy-id/follow'],
      ['DELETE', '/api/v1/user/dummy-id/follow'],
      ['GET', '/api/v1/user/dummy-id/followers'],
      ['GET', '/api/v1/user/dummy-id/following'],
      ['GET', '/api/v1/user/search?q=test'],
    ])('%s %s は404となる', async (method, path) => {
      const { token } = await createTestUser()
      const res = await app.request(path, {
        method,
        headers: { Authorization: `Bearer ${token}` },
      })
      expect(res.status).toBe(404)
    })

    test('プロフィール更新でisProfilePublicのみを指定した場合はバリデーションエラーとなる', async () => {
      const { token } = await createTestUser()
      const res = await app.request('/api/v1/user/profile', {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ isProfilePublic: true }),
      })
      expect(res.status).toBe(400)
    })
  })

  describe('POST /api/v1/user/auth/guest/register', () => {
    test('Authorizationヘッダーが未指定の場合にエラーとなる', async () => {
      const res = await app.request('/api/v1/user/auth/guest/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })

      const json = await res.json()
      expect(json).toMatchObject({
        status: 'error',
        errorCode: 'AUTH_FAILED',
      })
      expect(res.status).toBe(401)
    })

    test('匿名トークンでゲストユーザーが登録される', async () => {
      const credential = await handleAnonymousSignInByFirebase()
      const token = await credential.user.getIdToken()

      const res = await app.request('/api/v1/user/auth/guest/register', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      })

      const json = await res.json()
      expect(res.status).toBe(201)
      expect(json).toMatchObject({
        status: 'success',
        data: {
          userId: expect.any(String),
          name: expect.any(String),
        },
      })

      // DBでGUESTロールを確認
      const userId = json.data.userId
      const dbUser = await prisma.mUser.findFirst({
        where: { id: userId },
        select: { role: true },
      })
      expect(dbUser?.role).toBe('GUEST')
    })

    test('ゲストユーザー名を指定して登録できる', async () => {
      const credential = await handleAnonymousSignInByFirebase()
      const token = await credential.user.getIdToken()

      const res = await app.request('/api/v1/user/auth/guest/register', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name: 'テストゲスト' }),
      })

      const json = await res.json()
      expect(res.status).toBe(201)
      expect(json.data.name).toBe('テストゲスト')
    })

    test('通常の認証トークンではゲスト登録できない', async () => {
      const email = createRandomEmail()
      const credential = await handleRegisterByFirebase(email, 'password')
      const token = await credential.user.getIdToken()

      const res = await app.request('/api/v1/user/auth/guest/register', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      })

      const json = await res.json()
      expect(json).toMatchObject({
        status: 'error',
        errorCode: 'INVALID_REQUEST',
      })
      expect(res.status).toBe(400)
    })

    test('空白のみのゲストユーザー名はバリデーションエラーとなる', async () => {
      const credential = await handleAnonymousSignInByFirebase()
      const token = await credential.user.getIdToken()

      const res = await app.request('/api/v1/user/auth/guest/register', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name: '   ' }),
      })

      const json = await res.json()
      expect(res.status).toBe(400)
      expect(json).toMatchObject({
        status: 'error',
        errorCode: 'VALIDATION_ERROR',
        details: expect.arrayContaining([
          {
            field: 'name',
            message: expect.any(String),
          },
        ]),
      })
    })

    test('同一匿名UIDでの重複登録は既存ユーザーを返す（冪等性）', async () => {
      const credential = await handleAnonymousSignInByFirebase()
      const token = await credential.user.getIdToken()

      const res1 = await app.request('/api/v1/user/auth/guest/register', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      })
      const json1 = await res1.json()

      const res2 = await app.request('/api/v1/user/auth/guest/register', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      })
      const json2 = await res2.json()

      expect(json1.data.userId).toBe(json2.data.userId)
    })
  })

  describe('プラン管理 API', () => {
    describe('GET /api/v1/user/profile - plan フィールド', () => {
      test('USER ロールのユーザーは plan: FREE を返す', async () => {
        const { token } = await createTestUser()

        const res = await app.request('/api/v1/user/profile', {
          method: 'GET',
          headers: { Authorization: `Bearer ${token}` },
        })
        const json = await res.json()

        expect(res.status).toBe(200)
        expect(json.data.plan).toBe('FREE')
      })

      test('GUEST ロールのユーザーは plan: null を返す', async () => {
        const { token } = await createGuestUser()

        const res = await app.request('/api/v1/user/profile', {
          method: 'GET',
          headers: { Authorization: `Bearer ${token}` },
        })
        const json = await res.json()

        expect(res.status).toBe(200)
        expect(json.data.plan).toBeNull()
      })
    })

    describe('GET /api/v1/user/plan/histories', () => {
      test('未認証の場合は 401 を返す', async () => {
        await testAuthRequired('/api/v1/user/plan/histories', 'GET')
      })

      test('USER ロールのユーザーは初期 FREE 履歴を取得できる', async () => {
        const { token } = await createTestUser()

        const res = await app.request('/api/v1/user/plan/histories', {
          method: 'GET',
          headers: { Authorization: `Bearer ${token}` },
        })
        const json = await res.json()

        expect(res.status).toBe(200)
        expect(json.data).toHaveLength(1)
        expect(json.data[0].plan).toBe('FREE')
      })
    })

    describe('PATCH /api/v1/user/admin/plan', () => {
      test('未認証の場合は 401 を返す', async () => {
        await testAuthRequired('/api/v1/user/admin/plan', 'PATCH', {
          targetUserId: 'dummy',
          plan: 'PREMIUM',
        })
      })

      test('USER ロールが呼ぶと 403 を返す', async () => {
        const { token } = await createTestUser()
        const target = await createTestUser()

        const res = await app.request('/api/v1/user/admin/plan', {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            targetUserId: target.userId,
            plan: 'PREMIUM',
          }),
        })

        expect(res.status).toBe(403)
      })

      test('ADMIN が USER ロールのユーザーのプランを PREMIUM に変更できる', async () => {
        const admin = await createTestUser()
        await createAdminUser(admin.token, admin.userId)
        const target = await createTestUser()

        // プラン変更
        const patchRes = await app.request('/api/v1/user/admin/plan', {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${admin.token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            targetUserId: target.userId,
            plan: 'PREMIUM',
            reason: 'テスト用プラン変更',
          }),
        })
        expect(patchRes.status).toBe(200)

        // 履歴を確認
        const histRes = await app.request('/api/v1/user/plan/histories', {
          method: 'GET',
          headers: { Authorization: `Bearer ${target.token}` },
        })
        const histJson = await histRes.json()

        expect(histJson.data).toHaveLength(2)
        expect(histJson.data[0].plan).toBe('PREMIUM')
        expect(histJson.data[0].reason).toBe('テスト用プラン変更')
      })

      test('存在しないユーザーIDを指定すると 404 を返す', async () => {
        const admin = await createTestUser()
        await createAdminUser(admin.token, admin.userId)

        const res = await app.request('/api/v1/user/admin/plan', {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${admin.token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            targetUserId: 'nonexistent-id',
            plan: 'PREMIUM',
          }),
        })

        expect(res.status).toBe(404)
      })

      test('GUEST ロールのユーザーを対象にすると 403 を返す', async () => {
        const admin = await createTestUser()
        await createAdminUser(admin.token, admin.userId)
        const guest = await createGuestUser()

        const res = await app.request('/api/v1/user/admin/plan', {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${admin.token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ targetUserId: guest.userId, plan: 'PREMIUM' }),
        })

        expect(res.status).toBe(403)
      })

      test('ADMIN ロールのユーザーを対象にすると 403 を返す', async () => {
        const admin = await createTestUser()
        await createAdminUser(admin.token, admin.userId)
        const anotherAdmin = await createTestUser()
        await createAdminUser(anotherAdmin.token, anotherAdmin.userId)

        const res = await app.request('/api/v1/user/admin/plan', {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${admin.token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            targetUserId: anotherAdmin.userId,
            plan: 'PREMIUM',
          }),
        })

        expect(res.status).toBe(403)
      })
    })
  })
})
