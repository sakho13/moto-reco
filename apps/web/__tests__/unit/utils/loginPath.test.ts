import { describe, expect, it } from 'vitest'
import { buildLoginPath } from '@/lib/utils/loginPath'

describe('buildLoginPath', () => {
  it('戻り先を redirect に持つログイン画面のパスを返す', () => {
    expect(buildLoginPath('/app/profile/notifications')).toBe(
      '/app/login?redirect=%2Fapp%2Fprofile%2Fnotifications'
    )
  })

  it('戻り先のクエリを、ログイン画面自身のクエリと混ざらないように保つ', () => {
    const returnTo = '/app/my-bike/bike-1?tab=maintenance&from=email'

    const params = new URL(buildLoginPath(returnTo), 'https://example.com')
      .searchParams

    expect([...params.keys()]).toEqual(['redirect'])
    expect(params.get('redirect')).toBe(returnTo)
  })
})
