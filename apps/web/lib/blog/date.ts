import { formatInUserTimezone } from '@repo/shared-utils'
import type { Blog } from '@/lib/microcms/types'

const BLOG_TIMEZONE = 'Asia/Tokyo'

type BlogDates = {
  publishedAt: string
  publishedLabel: string
  /** 公開日より後の日に更新された記事だけが持つ */
  updated?: { at: string; label: string }
}

function formatBlogDate(date: string): string {
  return formatInUserTimezone(date, BLOG_TIMEZONE, 'yyyy年M月d日')
}

/**
 * 記事に表示する公開日と更新日を、日本時間の日付で返す
 */
export function getBlogDates(
  blog: Pick<Blog, 'publishedAt' | 'createdAt' | 'updatedAt'>
): BlogDates {
  const publishedAt = blog.publishedAt ?? blog.createdAt
  const publishedLabel = formatBlogDate(publishedAt)
  const updatedLabel = formatBlogDate(blog.updatedAt)
  const isUpdated =
    updatedLabel !== publishedLabel &&
    new Date(blog.updatedAt) > new Date(publishedAt)

  return {
    publishedAt,
    publishedLabel,
    ...(isUpdated
      ? { updated: { at: blog.updatedAt, label: updatedLabel } }
      : {}),
  }
}
