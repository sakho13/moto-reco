import { BASE_URL } from './env'

/**
 * API 経由で使い方の案内を閉じた状態にする
 */
export async function dismissGuideTour(token: string): Promise<void> {
  const res = await fetch(`${BASE_URL}/api/v1/user/guide-tour/dismiss`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    signal: AbortSignal.timeout(30_000),
  })
  if (!res.ok) {
    throw new Error(
      `使い方の案内を閉じられません: ${res.status} ${await res.text()}`
    )
  }
}
