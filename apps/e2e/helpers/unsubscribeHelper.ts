import { UnsubscribeTokenService } from '@repo/email'
import { BASE_URL } from './env'

/**
 * お知らせメールに載る、メールを止めるためのトークンを作る
 *
 * @param authToken - 対象ユーザーの Firebase ID トークン
 * @param kind - 止めるメールの種類（省略時はメンテナンス通知）
 */
export async function createUnsubscribeToken(
  authToken: string,
  kind: 'maintenance' | 'insurance' = 'maintenance'
): Promise<string> {
  const res = await fetch(`${BASE_URL}/api/v1/user/profile`, {
    headers: { Authorization: `Bearer ${authToken}` },
    signal: AbortSignal.timeout(30_000),
  })
  if (!res.ok) {
    throw new Error(`プロフィール取得失敗: ${res.status} ${await res.text()}`)
  }
  const json = (await res.json()) as { data: { userId: string } }

  return new UnsubscribeTokenService(
    process.env['EMAIL_UNSUBSCRIBE_SECRET']
  ).issue(json.data.userId, kind)
}
