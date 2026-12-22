import { describe, expect, test } from 'vitest'
import { AWARD_SEEN_MAX_IDS } from '@repo/shared-types'
import { splitAwardSeenIds } from '@/components/award/splitAwardSeenIds'

const makeIds = (count: number): string[] =>
  Array.from({ length: count }, (_, i) => `award-${i + 1}`)

describe('splitAwardSeenIds', () => {
  test('上限以下のときは1回で送る', () => {
    const ids = makeIds(AWARD_SEEN_MAX_IDS)
    expect(splitAwardSeenIds(ids)).toEqual([ids])
  })

  test('上限を超えるときは上限ごとに分け、順番と件数を保つ', () => {
    const ids = makeIds(AWARD_SEEN_MAX_IDS * 2 + 1)
    const chunks = splitAwardSeenIds(ids)
    expect(chunks.map((c) => c.length)).toEqual([
      AWARD_SEEN_MAX_IDS,
      AWARD_SEEN_MAX_IDS,
      1,
    ])
    expect(chunks.flat()).toEqual(ids)
  })

  test('IDがないときは送らない', () => {
    expect(splitAwardSeenIds([])).toEqual([])
  })
})
