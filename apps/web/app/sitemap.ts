import type { MetadataRoute } from 'next'
import { connection } from 'next/server'
import { prisma } from '@repo/database'
import type {
  GoodsModelSitemapEntry,
  IGoodsModelRepository,
} from '@repo/shared-domain'
import { getCurrentDate } from '@repo/shared-utils'
import { PrismaGoodsModelRepository } from '@/lib/api/server/repositories/PrismaGoodsModelRepository'
import { getBlogs } from '@/lib/microcms/blog'
import { SITE_URL } from '@/lib/statics'

const GOODS_SITEMAP_FETCH_TIMEOUT_MS = 5000

/**
 * グッズ型番のsitemapエントリを取得する。
 * DBに接続できない・応答が遅いときもsitemap全体の生成を止めないよう、
 * 取得失敗・タイムアウト時は空配列にフォールバックする（microCMSのsafeGetListと同様の方針）
 */
async function getGoodsSitemapEntries(
  repository: IGoodsModelRepository
): Promise<GoodsModelSitemapEntry[]> {
  try {
    return await Promise.race([
      repository.findAllForSitemap(),
      new Promise<never>((_, reject) =>
        setTimeout(
          () => reject(new Error('goods sitemap取得がタイムアウトしました')),
          GOODS_SITEMAP_FETCH_TIMEOUT_MS
        )
      ),
    ])
  } catch (error) {
    console.error('[sitemap:goods] 取得失敗', {
      message: error instanceof Error ? error.message : String(error),
    })
    return []
  }
}

/**
 * サイトマップを生成する
 *
 * @remarks
 * ビルド環境は microCMS と DB に接続できないため、事前生成すると記事とグッズが欠ける。
 * リクエスト時に生成する。
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection()
  const now = getCurrentDate()
  const goodsModelRepo = new PrismaGoodsModelRepository(prisma)

  const [blogs, goodsEntries] = await Promise.all([
    getBlogs(),
    getGoodsSitemapEntries(goodsModelRepo),
  ])

  const latestBlogUpdatedAt = blogs
    .map((blog) => blog.updatedAt)
    .sort()
    .at(-1)

  const staticPages: MetadataRoute.Sitemap = [
    {
      url: SITE_URL,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 1,
    },
    {
      url: `${SITE_URL}/about`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${SITE_URL}/faq`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.7,
    },
    {
      url: `${SITE_URL}/docs/mcp`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: `${SITE_URL}/moped-test`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/pricing`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${SITE_URL}/goods`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.6,
    },
    {
      url: `${SITE_URL}/blog`,
      lastModified: latestBlogUpdatedAt,
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/release-note`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/privacy-policy`,
      lastModified: now,
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/contact`,
      lastModified: now,
      changeFrequency: 'yearly',
      priority: 0.3,
    },
  ]

  const blogPages: MetadataRoute.Sitemap = blogs.map((blog) => ({
    url: `${SITE_URL}/blog/${blog.slug}`,
    lastModified: new Date(blog.updatedAt),
    changeFrequency: 'weekly',
    priority: 0.7,
  }))

  const goodsPages: MetadataRoute.Sitemap = goodsEntries.map((goods) => ({
    url: `${SITE_URL}/goods/${goods.id}`,
    lastModified: goods.updatedAt,
    changeFrequency: 'monthly',
    priority: 0.5,
  }))

  return [...staticPages, ...blogPages, ...goodsPages]
}
