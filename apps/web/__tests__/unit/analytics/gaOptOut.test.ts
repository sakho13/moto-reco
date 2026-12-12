import { NextRequest } from 'next/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GET } from '@/app/ga-optout/route'
import {
  buildGaOptOutScript,
  GA_OPT_OUT_COOKIE_NAME,
  getGaMeasurementId,
} from '@/lib/analytics/optOut'

const GA_ID = 'G-TEST123'

const runOptOutScript = (cookie: string): Record<string, unknown> => {
  const fakeWindow: Record<string, unknown> = {}
  new Function('document', 'window', buildGaOptOutScript(GA_ID))(
    { cookie },
    fakeWindow
  )
  return fakeWindow
}

describe('buildGaOptOutScript', () => {
  it('除外用 Cookie があれば ga-disable フラグを立てる', () => {
    expect(runOptOutScript('a=1; ga_optout=1; b=2')).toEqual({
      'ga-disable-G-TEST123': true,
    })
  })

  it('除外用 Cookie が先頭にだけあっても ga-disable フラグを立てる', () => {
    expect(runOptOutScript('ga_optout=1')).toEqual({
      'ga-disable-G-TEST123': true,
    })
  })

  it('除外用 Cookie がなければ何もしない', () => {
    expect(runOptOutScript('a=1; b=2')).toEqual({})
  })

  it('値が 1 以外や名前が部分一致の Cookie では何もしない', () => {
    expect(runOptOutScript('ga_optout=0; x_ga_optout=1')).toEqual({})
  })
})

describe('getGaMeasurementId', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('本番ビルドでは測定IDを返す', () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID', GA_ID)
    expect(getGaMeasurementId()).toBe(GA_ID)
  })

  it('本番ビルド以外では null を返す', () => {
    vi.stubEnv('NODE_ENV', 'development')
    vi.stubEnv('NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID', GA_ID)
    expect(getGaMeasurementId()).toBeNull()
  })

  it('測定IDが未設定なら null を返す', () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID', '')
    expect(getGaMeasurementId()).toBeNull()
  })
})

describe('GET /ga-optout', () => {
  it('除外用 Cookie を1年の期限で付ける', () => {
    const response = GET(new NextRequest('http://localhost/ga-optout'))
    const cookie = response.cookies.get(GA_OPT_OUT_COOKIE_NAME)

    expect(response.status).toBe(200)
    expect(cookie).toEqual(
      expect.objectContaining({
        value: '1',
        maxAge: 60 * 60 * 24 * 365,
        path: '/',
        sameSite: 'lax',
      })
    )
    expect(cookie?.httpOnly).toBeFalsy()
  })

  it('clear を付けると除外用 Cookie を消す', () => {
    const response = GET(new NextRequest('http://localhost/ga-optout?clear'))
    const cookie = response.cookies.get(GA_OPT_OUT_COOKIE_NAME)

    expect(cookie?.value).toBe('')
    expect(cookie?.path).toBe('/')
    expect(cookie?.expires).toEqual(new Date(0))
  })

  it('結果を伝えるテキストをキャッシュさせずに返す', async () => {
    const response = GET(new NextRequest('http://localhost/ga-optout'))

    expect(response.headers.get('Content-Type')).toBe(
      'text/plain; charset=utf-8'
    )
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    expect(await response.text()).toContain('送信されません')
  })
})
