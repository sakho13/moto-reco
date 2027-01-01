import { describe, expect, it } from 'vitest'
import { shouldResetUserCache } from '@/lib/utils/authUserChange'

describe('shouldResetUserCache', () => {
  it('最初の通知では捨てない（ページを開いたときの認証状態の復元）', () => {
    expect(shouldResetUserCache(undefined, 'user-a')).toBe(false)
    expect(shouldResetUserCache(undefined, null)).toBe(false)
  })

  it('ログアウトしたら捨てる', () => {
    expect(shouldResetUserCache('user-a', null)).toBe(true)
  })

  it('別のアカウントでログインしたら捨てる', () => {
    expect(shouldResetUserCache(null, 'user-b')).toBe(true)
    expect(shouldResetUserCache('user-a', 'user-b')).toBe(true)
  })

  it('同じユーザーのままなら捨てない（ID トークンの更新・ゲストのアカウント連携）', () => {
    expect(shouldResetUserCache('user-a', 'user-a')).toBe(false)
  })

  it('未ログインのままなら捨てない', () => {
    expect(shouldResetUserCache(null, null)).toBe(false)
  })
})
