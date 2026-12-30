import type { MetadataRoute } from 'next'
import { connection } from 'next/server'
import { getBlogs } from '@/lib/microcms/blog'
import { SITE_URL } from '@/lib/statics'

/**
 * 更新日を持たない固定ページ
 */
const STATIC_PAGES: MetadataRoute.Sitemap = [
  { url: SITE_URL, changeFrequency: 'monthly', priority: 1 },
  { url: `${SITE_URL}/about`, changeFrequency: 'monthly', priority: 0.7 },
  { url: `${SITE_URL}/faq`, changeFrequency: 'weekly', priority: 0.7 },
  { url: `${SITE_URL}/docs/mcp`, changeFrequency: 'monthly', priority: 0.6 },
  { url: `${SITE_URL}/moped-test`, changeFrequency: 'weekly', priority: 0.8 },
  { url: `${SITE_URL}/pricing`, changeFrequency: 'monthly', priority: 0.7 },
  { url: `${SITE_URL}/release-note`, changeFrequency: 'weekly', priority: 0.5 },
  {
    url: `${SITE_URL}/privacy-policy`,
    changeFrequency: 'yearly',
    priority: 0.3,
  },
  { url: `${SITE_URL}/contact`, changeFrequency: 'yearly', priority: 0.3 },
]

/**
 * サイトマップを生成する
 *
 * @remarks
 * ビルド環境は microCMS に接続できないため、事前生成すると記事が欠ける。
 * リクエスト時に生成する。
 * noindex のページ（グッズ）は載せない。
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection()
  const blogs = await getBlogs()

  const latestBlogUpdatedAt = blogs
    .map((blog) => blog.updatedAt)
    .sort()
    .at(-1)

  const blogPages: MetadataRoute.Sitemap = blogs.map((blog) => ({
    url: `${SITE_URL}/blog/${blog.slug}`,
    lastModified: new Date(blog.updatedAt),
    changeFrequency: 'weekly',
    priority: 0.7,
  }))

  return [
    ...STATIC_PAGES,
    {
      url: `${SITE_URL}/blog`,
      lastModified: latestBlogUpdatedAt,
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    ...blogPages,
  ]
}
