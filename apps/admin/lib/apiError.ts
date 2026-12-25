import { isAxiosError } from 'axios'

/**
 * 管理APIのエラー応答を取り出す
 *
 * @returns 管理APIからの応答でなければ null
 */
export function getApiError(
  error: unknown
): { status: number; message: string; details: unknown } | null {
  if (!isAxiosError(error) || !error.response) return null
  const data = error.response.data as {
    message?: unknown
    details?: unknown
  } | null
  return {
    status: error.response.status,
    message:
      typeof data?.message === 'string' ? data.message : '処理に失敗しました',
    details: data?.details,
  }
}
