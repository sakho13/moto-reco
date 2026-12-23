import type { ApiResponseNotificationItem } from '@repo/shared-types'

/**
 * お知らせ（メンテナンス通知・保険の満了通知）から開く画面へのリンク
 */
export type ReminderLink = {
  href: string
  label: string
}

/**
 * メンテナンス通知・保険の満了通知なら、対象のバイクの画面へのリンクを返す。それ以外は null
 *
 * @remarks
 * - メンテナンス通知: マイバイクの画面（点検予定）
 * - 保険の満了通知: マイバイクの保険の画面
 *
 * metadata に正しいマイバイクIDがなければ null。
 */
export function getReminderLink(
  notification: Pick<ApiResponseNotificationItem, 'type' | 'metadata'>
): ReminderLink | null {
  if (
    notification.type !== 'BIKE_MAINTENANCE_REMINDER' &&
    notification.type !== 'BIKE_INSURANCE_REMINDER'
  ) {
    return null
  }

  const bikeId = notification.metadata?.myUserBikeId
  if (typeof bikeId !== 'string' || bikeId === '') return null

  const bikePath = `/app/my-bike/${encodeURIComponent(bikeId)}`
  if (notification.type === 'BIKE_INSURANCE_REMINDER') {
    return { href: `${bikePath}/insurances`, label: '保険を見る' }
  }
  return { href: bikePath, label: '点検予定を見る' }
}
