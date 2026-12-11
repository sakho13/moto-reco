/** GA4 への送信を止めるブラウザに付ける Cookie の名前 */
export const GA_OPT_OUT_COOKIE_NAME = 'ga_optout'

/**
 * GA4 の測定IDを返す
 *
 * @returns 本番ビルド以外、または未設定のときは null
 */
export function getGaMeasurementId(): string | null {
  if (process.env.NODE_ENV !== 'production') return null
  return process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || null
}

/**
 * 除外用 Cookie があれば `window['ga-disable-<測定ID>']` を立てるスクリプトを組み立てる
 *
 * @remarks
 * `gtag()` の呼び出しより前に実行する必要がある。
 */
export function buildGaOptOutScript(gaId: string): string {
  const cookie = JSON.stringify(`${GA_OPT_OUT_COOKIE_NAME}=1`)
  const flag = JSON.stringify(`ga-disable-${gaId}`)
  return `if(document.cookie.split('; ').includes(${cookie})){window[${flag}]=true}`
}
