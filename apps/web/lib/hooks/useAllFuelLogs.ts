import useSWR from 'swr'
import { ApiV1Error } from '@repo/shared-domain'
import type {
  ApiResponseFuelLogDetail,
  ApiResponseFuelLogList,
  FuelLogPeriod,
  SuccessResponse,
} from '@repo/shared-types'
import { authenticatedFetch } from '@/lib/api/client'

/** 給油履歴一覧APIの1ページの上限件数 */
const PER_SIZE = 100

/** 1ページ目だけを取得する同じURLのSWRキーと、キャッシュを分けるための目印 */
const ALL_PAGES_MARK = '#all-pages'

type Options = {
  period?: FuelLogPeriod
  keyword?: string
}

function buildKey(bikeId: string, { period, keyword }: Options): string {
  const query = new URLSearchParams({
    'sort-by': 'refueled-at',
    'sort-order': 'desc',
    'per-size': String(PER_SIZE),
  })
  if (period) query.set('period', period)
  if (keyword) query.set('keyword', keyword)
  return `/api/v1/user-bike/bike/${bikeId}/fuel-logs?${query}${ALL_PAGES_MARK}`
}

async function fetchAllPages(key: string): Promise<ApiResponseFuelLogDetail[]> {
  const baseUrl = key.replace(ALL_PAGES_MARK, '')
  const fuelLogs: ApiResponseFuelLogDetail[] = []

  for (let page = 1; ; page += 1) {
    const response = await authenticatedFetch(`${baseUrl}&page=${page}`, {
      method: 'GET',
    })
    if (!response.ok) {
      const errorData = await response.json()
      throw new ApiV1Error(
        errorData.errorCode || 'SERVER_ERROR',
        errorData.message || '給油履歴の取得に失敗しました'
      )
    }
    const json =
      (await response.json()) as SuccessResponse<ApiResponseFuelLogList>
    fuelLogs.push(...json.data)
    if (json.data.length < PER_SIZE) return fuelLogs
  }
}

/**
 * 条件に合う給油履歴を、件数の上限なく全件取得する（給油日の新しい順）
 *
 * @remarks
 * 一覧APIは1回に100件までのため、最後のページまで続けて取得する。
 */
export function useAllFuelLogs(bikeId: string | null, options: Options = {}) {
  return useSWR(bikeId ? buildKey(bikeId, options) : null, fetchAllPages, {
    keepPreviousData: true,
  })
}
