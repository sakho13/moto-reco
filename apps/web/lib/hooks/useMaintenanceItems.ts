'use client'

import useSWR, { mutate, type SWRResponse } from 'swr'
import { ApiV1Error } from '@repo/shared-domain'
import type {
  ApiResponseMaintenanceItems,
  MaintenanceSettingUpdateRequest,
  MaintenanceType,
  SuccessResponse,
} from '@repo/shared-types'
import { apiDelete, apiPut, authenticatedFetch } from '../api/client'

/**
 * マイバイクのメンテナンス項目一覧のSWRキーを組み立てる
 */
const buildItemsKey = (
  bikeId: string
): `/api/v1/maintenance/items?myUserBikeId=${string}` =>
  `/api/v1/maintenance/items?myUserBikeId=${bikeId}`

/**
 * マイバイクの設定を反映したメンテナンス項目（19項目）を取得するフック
 *
 * @remarks
 * 推奨間隔は設定を反映した値で、既定値は `defaultRecommended*` に入る。
 * 通知オフの項目（`isEnabled: false`）も含めて返す。
 */
export function useMaintenanceItems(
  bikeId: string | null
): SWRResponse<ApiResponseMaintenanceItems, ApiV1Error> {
  return useSWR(bikeId ? buildItemsKey(bikeId) : null, async (url: string) => {
    const response = await authenticatedFetch(url, { method: 'GET' })
    if (!response.ok) {
      const errorData = await response.json()
      throw new ApiV1Error(
        errorData.errorCode || 'SERVER_ERROR',
        errorData.message || 'メンテナンス項目の取得に失敗しました'
      )
    }
    const json =
      (await response.json()) as SuccessResponse<ApiResponseMaintenanceItems>
    return json.data
  })
}

/**
 * 項目一覧と点検予定（`limit` 違いのキーを含む）のキャッシュを再検証する
 */
async function revalidateMaintenanceCaches(bikeId: string): Promise<void> {
  const schedulePrefix = `/api/v1/user-bike/bike/${bikeId}/maintenance-schedule`
  await mutate(
    (key) =>
      typeof key === 'string' &&
      (key === buildItemsKey(bikeId) || key.startsWith(schedulePrefix)),
    undefined,
    { revalidate: true }
  ).catch(() => {})
}

/**
 * メンテナンス項目の点検間隔・通知設定を保存する
 *
 * @throws {ApiV1Error} 保存に失敗した場合
 */
export async function updateMaintenanceSetting(
  bikeId: string,
  type: MaintenanceType,
  request: MaintenanceSettingUpdateRequest
): Promise<void> {
  await apiPut(
    `/api/v1/user-bike/bike/${bikeId}/maintenance-settings/${type}`,
    request
  )
  await revalidateMaintenanceCaches(bikeId)
}

/**
 * メンテナンス項目の設定を消して既定値に戻す
 *
 * @throws {ApiV1Error} 削除に失敗した場合
 */
export async function resetMaintenanceSetting(
  bikeId: string,
  type: MaintenanceType
): Promise<void> {
  await apiDelete(
    `/api/v1/user-bike/bike/${bikeId}/maintenance-settings/${type}`
  )
  await revalidateMaintenanceCaches(bikeId)
}
