'use client'

import { useMemo } from 'react'
import useSWR from 'swr'
import type { MaintenanceScheduleLogSummary } from '@repo/shared-domain'
import type {
  ApiResponseMaintenanceLogList,
  ApiResponseUserBikeDetail,
  SuccessResponse,
} from '@repo/shared-types'
import { authenticatedFetch } from '../api/client'
import { toScheduleLogs } from '@/components/maintenance-setting/maintenanceSettingForecast'

type MaintenanceForecastSource = {
  /** 整備記録（新しい順に最大100件）。取得前・取得失敗時は null */
  scheduleLogs: MaintenanceScheduleLogSummary[] | null
  /** 車両の総走行距離（km）。取得前・取得失敗時は null */
  currentMileage: number | null
}

async function fetchData<T>(url: string): Promise<T | null> {
  const response = await authenticatedFetch(url, { method: 'GET' })
  if (!response.ok) return null
  const json = (await response.json()) as SuccessResponse<T>
  return json.data
}

/**
 * 点検間隔の設定画面で「次の点検」を求めるための整備記録と総走行距離を取得する
 *
 * @remarks
 * SWR のキーはメンテナンス履歴画面（項目別ビュー・総走行距離）と同じにして
 * キャッシュを共有する。
 */
export function useMaintenanceForecastSource(
  bikeId: string | null
): MaintenanceForecastSource {
  const { data: logs } = useSWR(
    bikeId
      ? `/api/v1/user-bike/bike/${bikeId}/maintenance-logs?sort-order=desc&per-size=100&page=1`
      : null,
    fetchData<ApiResponseMaintenanceLogList>
  )
  const { data: bike } = useSWR(
    bikeId ? `/api/v1/user-bike/bike/${bikeId}` : null,
    fetchData<ApiResponseUserBikeDetail>
  )

  const scheduleLogs = useMemo(
    () => (logs ? toScheduleLogs(logs) : null),
    [logs]
  )

  return { scheduleLogs, currentMileage: bike?.totalMileage ?? null }
}
