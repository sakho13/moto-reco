import type {
  ApiResponseUserBikeDetail,
  UserBikeRegisterRequest,
  UserBikeUpdateRequest,
} from '@repo/shared-types'
import { apiClient } from '@/lib/api'

/** 愛車1台の取得先（SWR のキーにも使う） */
export function getUserBikeDetailPath(
  myUserBikeId: string
): `/api/v1/user-bike/bike/${string}` {
  return `/api/v1/user-bike/bike/${myUserBikeId}`
}

/** 愛車1台を取得する */
export async function fetchUserBikeDetail(
  path: `/api/v1/user-bike/bike/${string}`
): Promise<ApiResponseUserBikeDetail> {
  const response = await apiClient.apiGet(path)
  return response.data
}

/** 愛車を登録し、登録した愛車の myUserBikeId を返す */
export async function registerUserBike(
  request: UserBikeRegisterRequest
): Promise<string> {
  const registered = await apiClient.apiPost(
    '/api/v1/user-bike/register',
    request
  )
  return registered.data.myUserBikeId
}

/** 愛車の情報を更新する */
export async function updateUserBike(
  myUserBikeId: string,
  request: UserBikeUpdateRequest
): Promise<void> {
  await apiClient.apiPatch(getUserBikeDetailPath(myUserBikeId), request)
}
