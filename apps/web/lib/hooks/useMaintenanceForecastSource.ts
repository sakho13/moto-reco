'use client'

import { useMemo } from 'react'
import useSWR from 'swr'
import type { MaintenanceScheduleLogSummary } from '@repo/shared-domain'
import type {
  ApiResponseMaintenanceScheduleList,
  ApiResponseUserBikeDetail,
  SuccessResponse,
} from '@repo/shared-types'
import { toScheduleLogs } from '@/components/maintenance-setting/maintenanceSettingForecast'
import { authenticatedFetch } from '../api/client'

type MaintenanceForecastSource = {
  /** 項目ごとの前回の整備記録。取得前・取得失敗時は null */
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
 * 点検間隔の設定画面で「次の点検」を求めるための、項目ごとの前回の整備記録と総走行距離を取得する
 *
 * @remarks
 * 前回の整備記録は、通知オフの項目を含めた点検予定（全整備記録から求めたもの）から取り出す。
 * 総走行距離の SWR のキーはメンテナンス履歴画面と同じにしてキャッシュを共有する。
 */
export function useMaintenanceForecastSource(
  bikeId: string | null
): MaintenanceForecastSource {
  const { data: schedule } = useSWR(
    bikeId
      ? `/api/v1/user-bike/bike/${bikeId}/maintenance-schedule?include-disabled=true`
      : null,
    fetchData<ApiResponseMaintenanceScheduleList>
  )
  const { data: bike } = useSWR(
    bikeId ? `/api/v1/user-bike/bike/${bikeId}` : null,
    fetchData<ApiResponseUserBikeDetail>
  )

  const scheduleLogs = useMemo(
    () => (schedule ? toScheduleLogs(schedule) : null),
    [schedule]
  )

  return { scheduleLogs, currentMileage: bike?.totalMileage ?? null }
}
