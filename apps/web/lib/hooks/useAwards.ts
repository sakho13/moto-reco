'use client'

import useSWR, { type SWRResponse } from 'swr'
import { ApiV1Error } from '@repo/shared-domain'
import type {
  ApiResponseAwardBook,
  ApiResponseUnseenAwards,
  SuccessResponse,
} from '@repo/shared-types'
import { authenticatedFetch } from '../api/client'
import { useAuth } from './useAuth'

/** 未確認のバッジの SWR キー */
export const UNSEEN_AWARDS_KEY = '/api/v1/awards/unseen'

async function fetchAwardData<T>(url: string, errorMessage: string) {
  const response = await authenticatedFetch(url, { method: 'GET' })
  if (!response.ok) {
    const errorData = await response.json()
    throw new ApiV1Error(
      errorData.errorCode || 'SERVER_ERROR',
      errorData.message || errorMessage
    )
  }
  const json = (await response.json()) as SuccessResponse<T>
  return json.data
}

/**
 * バッジを取得できる状態か判定する
 *
 * @remarks
 * ゲストはバッジを獲得できず API が 403 を返すため、取得しない。
 * ログイン状態が分かるまではゲストか判定できないため、取得を待つ。
 */
function useCanFetchAwards(): boolean {
  const { user, isGuest } = useAuth()
  return user !== null && !isGuest
}

/**
 * バッジコレクション（バッジの獲得状況と次の目標）を取得するフック
 *
 * @remarks
 * ゲストのときは取得せず、`data` は undefined のままになる。
 *
 * @param myBikeId - 指定すると、愛車ごとのバッジと次の目標をその愛車に絞る
 * @param enabled - false のときは取得しない
 */
export function useAwardBook(
  myBikeId?: string | null,
  enabled = true
): SWRResponse<ApiResponseAwardBook, ApiV1Error> {
  const canFetch = useCanFetchAwards()
  const key = !(enabled && canFetch)
    ? null
    : myBikeId
      ? `/api/v1/awards?myBikeId=${encodeURIComponent(myBikeId)}`
      : '/api/v1/awards'
  return useSWR(key, (url: string) =>
    fetchAwardData<ApiResponseAwardBook>(url, 'バッジの取得に失敗しました')
  )
}

/**
 * 獲得演出をまだ見ていないバッジを取得するフック
 *
 * @remarks
 * ゲストのときは取得せず、`data` は undefined のままになる。
 */
export function useUnseenAwards(): SWRResponse<
  ApiResponseUnseenAwards,
  ApiV1Error
> {
  const canFetch = useCanFetchAwards()
  return useSWR(
    canFetch ? UNSEEN_AWARDS_KEY : null,
    (url: string) =>
      fetchAwardData<ApiResponseUnseenAwards>(
        url,
        '獲得したバッジの取得に失敗しました'
      ),
    { revalidateOnFocus: false }
  )
}
