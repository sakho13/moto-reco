import { describe, expect, it } from 'vitest'
import { buildBlogPostingJsonLd } from '@/lib/blog/jsonLd'

const blog = {
  title: '記事タイトル',
  slug: 'sample',
  seoDescription: '記事の説明',
  eyecatch: { url: 'https://example.com/image.png', width: 1, height: 1 },
  createdAt: '2026-01-01T00:00:00.000Z',
  publishedAt: '2026-01-02T00:00:00.000Z',
  updatedAt: '2026-01-03T00:00:00.000Z',
}

describe('buildBlogPostingJsonLd', () => {
  it('記事の情報を BlogPosting として出力する', () => {
    expect(JSON.parse(buildBlogPostingJsonLd(blog))).toMatchObject({
      '@type': 'BlogPosting',
      headline: '記事タイトル',
      description: '記事の説明',
      image: ['https://example.com/image.png'],
      datePublished: '2026-01-02T00:00:00.000Z',
      dateModified: '2026-01-03T00:00:00.000Z',
      mainEntityOfPage: 'https://moto-reco.com/blog/sample',
    })
  })

  it('アイキャッチと説明がなければ項目ごと省く', () => {
    const json = JSON.parse(
      buildBlogPostingJsonLd({
        ...blog,
        eyecatch: undefined,
        seoDescription: '',
      })
    )
    expect(json).not.toHaveProperty('image')
    expect(json).not.toHaveProperty('description')
  })

  it('script 要素を閉じる文字列をエスケープし、値は保つ', () => {
    const title = '</script><script>alert(1)</script>'
    const output = buildBlogPostingJsonLd({ ...blog, title })
    expect(output).not.toContain('<')
    expect(JSON.parse(output).headline).toBe(title)
  })
})
