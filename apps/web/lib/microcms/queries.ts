import type { MicroCMSQueries } from 'microcms-js-sdk'
import { microCMSClient } from './config'

type SafeGetListOptions = {
  /** ログに出す取得元の名前。指定すると取得件数と失敗をログに残す */
  logContext?: string
  /** 応答をキャッシュする秒数。省略時はキャッシュしない */
  revalidate?: number
}

/**
 * MicroCMSのリスト取得をラップし、クライアント未設定時・取得失敗時は空配列を返す
 */
export async function safeGetList<T>(
  endpoint: string,
  queries: MicroCMSQueries,
  { logContext, revalidate }: SafeGetListOptions = {}
): Promise<T[]> {
  try {
    if (!microCMSClient) return []
    const data = await microCMSClient.getList<T>({
      endpoint,
      queries,
      ...(revalidate === undefined
        ? {}
        : { customRequestInit: { next: { revalidate } } }),
    })
    if (logContext) {
      console.log(`[${logContext}] 取得: ${data.contents.length}件`)
    }
    return data.contents
  } catch (error) {
    if (logContext) {
      console.error(`[${logContext}] 取得失敗`, {
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      })
    }
    return []
  }
}

/**
 * MicroCMSのリストから先頭1件を取得する。該当なし・取得失敗時は null を返す
 */
export async function safeGetListItem<T>(
  endpoint: string,
  queries: MicroCMSQueries
): Promise<T | null> {
  const contents = await safeGetList<T>(endpoint, { ...queries, limit: 1 })
  return contents[0] ?? null
}
