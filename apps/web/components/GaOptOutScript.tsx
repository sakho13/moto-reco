import { buildGaOptOutScript, getGaMeasurementId } from '@/lib/analytics/optOut'

/**
 * 除外用 Cookie のあるブラウザで GA4 への送信を止めるスクリプト
 *
 * @remarks
 * GA4 の初期化より先に実行されるよう、ルートレイアウトの `<head>` に置く。
 */
export function GaOptOutScript() {
  const gaId = getGaMeasurementId()

  if (!gaId) {
    return null
  }

  return (
    <script
      // biome-ignore lint/security/noDangerouslySetInnerHtml: GA のオプトアウト用スクリプトを自前で組み立てて埋め込む
      dangerouslySetInnerHTML={{ __html: buildGaOptOutScript(gaId) }}
    />
  )
}
