import { describe, expect, it } from 'vitest'
import { getBlogDates } from '@/lib/blog/date'

const blog = {
  createdAt: '2026-01-01T00:00:00.000Z',
  publishedAt: '2026-01-02T00:00:00.000Z',
  updatedAt: '2026-01-05T00:00:00.000Z',
}

describe('getBlogDates', () => {
  it('公開日と更新日を日本時間の日付で返す', () => {
    expect(
      getBlogDates({ ...blog, publishedAt: '2026-01-01T15:00:00.000Z' })
    ).toEqual({
      publishedAt: '2026-01-01T15:00:00.000Z',
      publishedLabel: '2026年1月2日',
      updated: { at: '2026-01-05T00:00:00.000Z', label: '2026年1月5日' },
    })
  })

  it('公開した日のうちの更新は、更新日として扱わない', () => {
    expect(
      getBlogDates({ ...blog, updatedAt: '2026-01-02T05:00:00.000Z' })
    ).not.toHaveProperty('updated')
  })

  it('更新日時が公開日時より前なら、更新日を返さない', () => {
    expect(
      getBlogDates({ ...blog, updatedAt: '2026-01-01T00:00:00.000Z' })
    ).not.toHaveProperty('updated')
  })

  it('公開日時がなければ作成日時を使う', () => {
    expect(
      getBlogDates({ ...blog, publishedAt: undefined }).publishedLabel
    ).toBe('2026年1月1日')
  })
})
