'use client'

import useSWR, { mutate, type SWRResponse } from 'swr'
import type { ApiV1Error } from '@repo/shared-domain'
import type {
  NotificationSetting,
  NotificationSettingUpdateRequest,
} from '@repo/shared-types'
import { apiGet, apiPut } from '../api/client'

const NOTIFICATION_SETTING_KEY = '/api/v1/user/notification-settings'

/**
 * ログイン中ユーザーの通知設定を取得するフック
 *
 * @remarks
 * 設定を保存していないユーザーには既定値が返る。`enabled` が false の間は取得しない。
 */
export function useNotificationSetting(
  enabled: boolean
): SWRResponse<NotificationSetting, ApiV1Error> {
  return useSWR(enabled ? NOTIFICATION_SETTING_KEY : null, async () => {
    const response = await apiGet(NOTIFICATION_SETTING_KEY)
    return response.data.notificationSetting
  })
}

/**
 * 通知設定を保存し、取得のキャッシュを反映後の設定で置き換える
 *
 * @throws {ApiV1Error} 保存に失敗した場合
 */
export async function updateNotificationSetting(
  request: NotificationSettingUpdateRequest
): Promise<NotificationSetting> {
  const response = await apiPut(NOTIFICATION_SETTING_KEY, request)
  const setting = response.data.notificationSetting
  await mutate(NOTIFICATION_SETTING_KEY, setting, { revalidate: false })
  return setting
}
