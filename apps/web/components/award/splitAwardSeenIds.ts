import { AWARD_SEEN_MAX_IDS } from '@repo/shared-types'

/**
 * 確認済みとして送るIDを、1回のリクエストの上限ごとに分ける
 *
 * @remarks
 * これまでの記録で獲得したバッジのまとめは、愛車の台数が多いと上限を超えることがある。
 */
export function splitAwardSeenIds(
  ids: readonly string[],
  size: number = AWARD_SEEN_MAX_IDS
): string[][] {
  const chunks: string[][] = []
  for (let i = 0; i < ids.length; i += size) {
    chunks.push(ids.slice(i, i + size))
  }
  return chunks
}
