'use client'

import useSWR, { mutate, type SWRResponse } from 'swr'
import type { ApiV1Error } from '@repo/shared-domain'
import type {
  ApiResponseInsuranceList,
  InsuranceUpsertRequest,
} from '@repo/shared-types'
import { apiDelete, apiGet, apiPost, apiPut } from '../api/client'

/**
 * マイバイクの保険一覧のSWRキー
 */
export const buildInsurancesKey = (
  bikeId: string
): `/api/v1/user-bike/bike/${string}/insurances` =>
  `/api/v1/user-bike/bike/${bikeId}/insurances`

/**
 * マイバイクの保険（自賠責・任意保険）の一覧を取得するフック
 *
 * @remarks
 * 満了日の新しい順に返る。期限の状態（`status`）はサーバーで判定済み。
 */
export function useInsurances(
  bikeId: string | null
): SWRResponse<ApiResponseInsuranceList, ApiV1Error> {
  return useSWR<ApiResponseInsuranceList, ApiV1Error>(
    bikeId ? buildInsurancesKey(bikeId) : null,
    async (url: ReturnType<typeof buildInsurancesKey>) => {
      const json = await apiGet(url)
      const data: ApiResponseInsuranceList = json.data
      return data
    }
  )
}

const revalidateInsurances = async (bikeId: string): Promise<void> => {
  await mutate(buildInsurancesKey(bikeId)).catch(() => {})
}

/**
 * 保険を登録する
 *
 * @throws {ApiV1Error} 登録に失敗した場合
 */
export async function createInsurance(
  bikeId: string,
  request: InsuranceUpsertRequest
): Promise<void> {
  await apiPost(buildInsurancesKey(bikeId), request)
  await revalidateInsurances(bikeId)
}

/**
 * 保険を更新する（全項目の置き換え）
 *
 * @throws {ApiV1Error} 更新に失敗した場合
 */
export async function updateInsurance(
  bikeId: string,
  insuranceId: string,
  request: InsuranceUpsertRequest
): Promise<void> {
  await apiPut(`${buildInsurancesKey(bikeId)}/${insuranceId}`, request)
  await revalidateInsurances(bikeId)
}

/**
 * 保険を削除する
 *
 * @throws {ApiV1Error} 削除に失敗した場合
 */
export async function deleteInsurance(
  bikeId: string,
  insuranceId: string
): Promise<void> {
  await apiDelete(`${buildInsurancesKey(bikeId)}/${insuranceId}`)
  await revalidateInsurances(bikeId)
}
