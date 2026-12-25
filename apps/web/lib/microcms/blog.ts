import { safeGetList, safeGetListItem } from './queries'
import type { Blog, BlogSummary } from './types'

const ENDPOINT = 'motoreco-blogs'

const BLOG_LIST_REVALIDATE_SECONDS = 300

const BLOG_SUMMARY_FIELDS = [
  'id',
  'title',
  'slug',
  'keyword',
  'tags',
  'eyecatch',
  'createdAt',
  'updatedAt',
  'publishedAt',
] as const satisfies readonly (keyof BlogSummary)[]

/**
 * 公開中の記事を新しい順に取得する。本文は含まない
 */
export async function getBlogs(): Promise<BlogSummary[]> {
  return safeGetList<BlogSummary>(
    ENDPOINT,
    {
      orders: '-publishedAt',
      limit: 100,
      fields: BLOG_SUMMARY_FIELDS.join(','),
    },
    { logContext: 'blog:list', revalidate: BLOG_LIST_REVALIDATE_SECONDS }
  )
}

export async function getBlogBySlug(slug: string): Promise<Blog | null> {
  return safeGetListItem<Blog>(ENDPOINT, {
    filters: `slug[equals]${slug}`,
  })
}
