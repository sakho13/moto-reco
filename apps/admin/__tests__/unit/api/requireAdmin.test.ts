import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, test, vi } from 'vitest'

const verifyIdToken = vi.fn()
const findFirst = vi.fn()

vi.mock('@repo/firebase-auth-server', () => ({
  getFirebaseAdminAuthClient: () => ({ verifyIdToken }),
}))
vi.mock('@repo/database', () => ({ prisma: { mUser: { findFirst } } }))

const { requireAdmin } = await import('@/lib/api/auth')
const { buildAdminIdTokenHeader } = await import('@/lib/adminIdToken')

const buildRequest = (headers: Record<string, string> = {}) =>
  new NextRequest('http://localhost/api/admin/users', { headers })

const getErrorStatus = async (request: NextRequest) => {
  const result = await requireAdmin(request)
  return 'error' in result ? result.error.status : null
}

describe('requireAdmin', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    verifyIdToken.mockResolvedValue({ uid: 'firebase-uid' })
    findFirst.mockResolvedValue({ id: 'user-id' })
  })

  test('専用ヘッダーのIDトークンを検証し、管理者のコンテキストを返す', async () => {
    const result = await requireAdmin(
      buildRequest(buildAdminIdTokenHeader('id-token'))
    )

    expect(result).toEqual({ ctx: { uid: 'firebase-uid', userId: 'user-id' } })
    expect(verifyIdToken).toHaveBeenCalledWith('id-token')
  })

  test('IAPの認証情報が Authorization にあっても専用ヘッダーのIDトークンを検証する', async () => {
    await requireAdmin(
      buildRequest({
        Authorization: 'Bearer iap-credential',
        ...buildAdminIdTokenHeader('id-token'),
      })
    )

    expect(verifyIdToken).toHaveBeenCalledWith('id-token')
  })

  test('専用ヘッダーがなければ401となる', async () => {
    expect(await getErrorStatus(buildRequest())).toBe(401)
    expect(verifyIdToken).not.toHaveBeenCalled()
  })

  test('Authorization だけでは401となる', async () => {
    const request = buildRequest({ Authorization: 'Bearer id-token' })

    expect(await getErrorStatus(request)).toBe(401)
    expect(verifyIdToken).not.toHaveBeenCalled()
  })

  test('IDトークンの検証に失敗したら401となる', async () => {
    verifyIdToken.mockRejectedValue(new Error('invalid token'))

    expect(
      await getErrorStatus(buildRequest(buildAdminIdTokenHeader('invalid')))
    ).toBe(401)
  })

  test('有効な管理者でなければ403となる', async () => {
    findFirst.mockResolvedValue(null)

    expect(
      await getErrorStatus(buildRequest(buildAdminIdTokenHeader('id-token')))
    ).toBe(403)
  })
})
