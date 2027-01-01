import type { Blog } from '@/lib/microcms/types'
import {
  APP_NAME,
  OPERATOR_NAME,
  OPERATOR_PROFILE_PATH,
  SITE_URL,
} from '@/lib/statics'

type BlogPostingSource = Pick<
  Blog,
  | 'title'
  | 'slug'
  | 'seoDescription'
  | 'eyecatch'
  | 'publishedAt'
  | 'createdAt'
  | 'updatedAt'
>

/**
 * 記事の構造化データ（schema.org の BlogPosting）を、script 要素に埋め込める JSON 文字列で返す
 *
 * @remarks
 * 記事の文字列に含まれる `<` で script 要素が閉じないように、`<` をエスケープする。
 */
export function buildBlogPostingJsonLd(blog: BlogPostingSource): string {
  const url = `${SITE_URL}/blog/${blog.slug}`

  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: blog.title,
    description: blog.seoDescription || undefined,
    image: blog.eyecatch ? [blog.eyecatch.url] : undefined,
    datePublished: blog.publishedAt ?? blog.createdAt,
    dateModified: blog.updatedAt,
    author: {
      '@type': 'Person',
      name: OPERATOR_NAME,
      url: `${SITE_URL}${OPERATOR_PROFILE_PATH}`,
    },
    publisher: {
      '@type': 'Organization',
      name: APP_NAME,
      url: SITE_URL,
    },
    mainEntityOfPage: url,
  }).replace(/</g, '\\u003c')
}
