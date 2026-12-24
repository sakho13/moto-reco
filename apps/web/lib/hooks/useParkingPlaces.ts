'use client'

import useSWR, { mutate, type SWRResponse } from 'swr'
import type { ApiV1Error } from '@repo/shared-domain'
import type {
  ApiResponseParkingPlaceDetail,
  ApiResponseParkingPlaceSearch,
  ParkingPlaceCreateInput,
  ParkingPlaceFlagReason,
  ParkingReportCreateInput,
} from '@repo/shared-types'
import { apiDelete, apiGet, apiPost } from '../api/client'
import type { ParkingSearchState } from '../parking/parkingSearchState'

const BASE_PATH = '/api/v1/parking-places' as const

/** 現在地を細かく送らないよう、小数第3位（約100m）に丸める */
const roundCoordinate = (value: number): string => value.toFixed(3)

const buildSearchKey = (
  { kind, filters, origin }: ParkingSearchState,
  myUserBikeId: string | null
): `${typeof BASE_PATH}?${string}` | null => {
  if (!origin) return null
  const params = new URLSearchParams({
    lat: roundCoordinate(origin.center.lat),
    lng: roundCoordinate(origin.center.lng),
    radius: String(origin.radius),
    kind,
  })
  if (myUserBikeId) {
    params.set('myUserBikeId', myUserBikeId)
    if (filters.fitOnly) params.set('fitOnly', 'true')
  }
  if (filters.covered) params.set('covered', 'true')
  if (filters.allDay) params.set('allDay', 'true')
  if (filters.groundLock) params.set('groundLock', 'true')
  if (filters.noReservation) params.set('noReservation', 'true')
  return `${BASE_PATH}?${params}`
}

/**
 * 周辺の駐車場・宿泊施設を検索するフック
 *
 * @param isReady 愛車の読み込みが終わり、検索してよいか
 */
export function useParkingPlaceSearch(
  state: ParkingSearchState,
  myUserBikeId: string | null,
  isReady: boolean
): SWRResponse<ApiResponseParkingPlaceSearch, ApiV1Error> {
  return useSWR<ApiResponseParkingPlaceSearch, ApiV1Error>(
    isReady ? buildSearchKey(state, myUserBikeId) : null,
    async (key: `${typeof BASE_PATH}?${string}`) => {
      const json = await apiGet(key)
      const data: ApiResponseParkingPlaceSearch = json.data
      return data
    },
    { keepPreviousData: true }
  )
}

/**
 * 駐車場・宿泊施設の詳細を取得するフック
 */
export function useParkingPlace(
  placeId: string,
  myUserBikeId: string | null,
  isReady: boolean
): SWRResponse<ApiResponseParkingPlaceDetail, ApiV1Error> {
  const query = myUserBikeId ? `?myUserBikeId=${myUserBikeId}` : ''
  return useSWR<ApiResponseParkingPlaceDetail, ApiV1Error>(
    isReady ? `${BASE_PATH}/${placeId}${query}` : null,
    async (key: `${typeof BASE_PATH}/${string}`) => {
      const json = await apiGet(key)
      const data: ApiResponseParkingPlaceDetail = json.data
      return data
    }
  )
}

/** 検索結果と詳細を取り直す */
const revalidateParkingPlaces = async (): Promise<void> => {
  await mutate(
    (key) => typeof key === 'string' && key.startsWith(BASE_PATH)
  ).catch(() => {})
}

/**
 * 場所を登録する
 *
 * @returns 登録した場所のID
 * @throws {ApiV1Error} 登録に失敗した場合。近くに同じ種類の場所があれば CONFLICT
 */
export async function createParkingPlace(
  input: ParkingPlaceCreateInput
): Promise<string> {
  const json = await apiPost(BASE_PATH, input)
  await revalidateParkingPlaces()
  return json.data.placeId
}

/** @throws {ApiV1Error} 報告に失敗した場合 */
export async function createParkingReport(
  placeId: string,
  input: ParkingReportCreateInput
): Promise<void> {
  await apiPost(`${BASE_PATH}/${placeId}/reports`, input)
  await revalidateParkingPlaces()
}

/** @throws {ApiV1Error} 削除に失敗した場合 */
export async function deleteParkingReport(
  placeId: string,
  reportId: string
): Promise<void> {
  await apiDelete(`${BASE_PATH}/${placeId}/reports/${reportId}`)
  await revalidateParkingPlaces()
}

/** @throws {ApiV1Error} 通報に失敗した場合 */
export async function flagParkingPlace(
  placeId: string,
  input: { reason: ParkingPlaceFlagReason; note: string }
): Promise<void> {
  await apiPost(`${BASE_PATH}/${placeId}/flags`, input)
  await revalidateParkingPlaces()
}
