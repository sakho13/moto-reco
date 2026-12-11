'use client'

import { GoogleAnalytics } from '@next/third-parties/google'
import { getGaMeasurementId } from '@/lib/analytics/optOut'

/**
 * Google Analytics統合コンポーネント
 * 環境変数の参照と条件分岐をコンポーネント内に隠蔽
 */
export function FirebaseAnalytics() {
  const gaId = getGaMeasurementId()

  if (!gaId) {
    return null
  }

  return <GoogleAnalytics gaId={gaId} />
}
