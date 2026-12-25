import { describe, expect, it } from 'vitest'
import { findAdjacentBlogs, selectRelatedBlogs } from '@/lib/blog/related'
import type { BlogSummary } from '@/lib/microcms/types'

function createBlog(
  slug: string,
  keyword: string[] = [],
  tags = ''
): BlogSummary {
  return {
    id: slug,
    slug,
    title: slug,
    keyword,
    tags,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  }
}

const slugs = (blogs: BlogSummary[]) => blogs.map((blog) => blog.slug)

describe('selectRelatedBlogs', () => {
  it('共通する語が多い記事を先に返し、自分自身は含めない', () => {
    const blogs = [
      createBlog('etc', ['バイク'], 'ETC'),
      createBlog('winter', ['バイク', 'メンテナンス'], 'バイク バッテリー'),
      createBlog('log', ['バイク', 'メンテナンス']),
      createBlog('schedule', ['バイク', 'メンテナンス'], 'バッテリー 寿命'),
    ]

    expect(slugs(selectRelatedBlogs('schedule', blogs))).toEqual([
      'winter',
      'log',
      'etc',
    ])
  })

  it('多くの記事に共通する語より、少ない記事だけに共通する語を優先する', () => {
    const blogs = [
      createBlog('a', ['初心者']),
      createBlog('b', ['初心者']),
      createBlog('c', ['免許']),
      createBlog('d', ['その他']),
      createBlog('current', ['初心者', '免許']),
    ]

    expect(slugs(selectRelatedBlogs('current', blogs, 1))).toEqual(['c'])
  })

  it('共通する語がなければ、元の並び順で件数を満たす', () => {
    const blogs = ['a', 'b', 'c', 'd', 'e'].map((slug) =>
      createBlog(slug, [slug])
    )

    expect(slugs(selectRelatedBlogs('c', blogs))).toEqual(['a', 'b', 'd'])
  })

  it('タグが未入力でも動く', () => {
    const noTags = { ...createBlog('a'), tags: undefined } as unknown
    expect(
      slugs(selectRelatedBlogs('b', [noTags as BlogSummary, createBlog('b')]))
    ).toEqual(['a'])
  })

  it('他の記事がなければ空配列を返す', () => {
    expect(selectRelatedBlogs('a', [createBlog('a')])).toEqual([])
    expect(selectRelatedBlogs('a', [])).toEqual([])
  })
})

describe('findAdjacentBlogs', () => {
  const blogs = ['new', 'middle', 'old'].map((slug) => createBlog(slug))

  it('前後の記事を返す', () => {
    const { newer, older } = findAdjacentBlogs('middle', blogs)
    expect(newer?.slug).toBe('new')
    expect(older?.slug).toBe('old')
  })

  it('端の記事では、存在しない側を null にする', () => {
    expect(findAdjacentBlogs('new', blogs).newer).toBeNull()
    expect(findAdjacentBlogs('old', blogs).older).toBeNull()
  })

  it('一覧にない記事では両方 null にする', () => {
    expect(findAdjacentBlogs('unknown', blogs)).toEqual({
      newer: null,
      older: null,
    })
  })
})
