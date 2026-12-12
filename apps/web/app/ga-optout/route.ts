import { type NextRequest, NextResponse } from 'next/server'
import { GA_OPT_OUT_COOKIE_NAME } from '@/lib/analytics/optOut'

const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365

/**
 * このブラウザからのアクセスを GA4 の計測から外す
 *
 * @remarks
 * `?clear` を付けると除外用 Cookie を消して計測に戻す。
 */
export function GET(request: NextRequest) {
  const shouldClear = request.nextUrl.searchParams.has('clear')

  const response = new NextResponse(
    shouldClear
      ? 'このブラウザからのアクセスを Google Analytics の計測に戻しました。'
      : 'このブラウザからのアクセスは Google Analytics に送信されません。',
    {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex',
      },
    }
  )

  if (shouldClear) {
    response.cookies.delete({ name: GA_OPT_OUT_COOKIE_NAME, path: '/' })
  } else {
    response.cookies.set(GA_OPT_OUT_COOKIE_NAME, '1', {
      maxAge: COOKIE_MAX_AGE_SECONDS,
      path: '/',
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    })
  }

  return response
}
