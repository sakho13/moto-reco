import type { ApiResponseNotificationItem } from '@repo/shared-types'

/**
 * メンテナンス通知なら、点検予定を見るマイバイクのIDを返す。それ以外は null
 */
export function getMaintenanceReminderBikeId(
  notification: Pick<ApiResponseNotificationItem, 'type' | 'metadata'>
): string | null {
  if (notification.type !== 'BIKE_MAINTENANCE_REMINDER') return null
  const bikeId = notification.metadata?.['myUserBikeId']
  return typeof bikeId === 'string' && bikeId !== '' ? bikeId : null
}
