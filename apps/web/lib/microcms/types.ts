import type { MicroCMSImage, MicroCMSListContent } from 'microcms-js-sdk'

export type Blog = {
  title: string
  slug: string
  keyword: string[]
  content: string
  eyecatch?: MicroCMSImage
  tags: string
  seoTitle: string
  seoDescription: string
} & MicroCMSListContent

/**
 * 一覧・関連記事の表示に使う、本文を除いた記事
 */
export type BlogSummary = Pick<
  Blog,
  | 'id'
  | 'title'
  | 'slug'
  | 'keyword'
  | 'tags'
  | 'eyecatch'
  | 'createdAt'
  | 'updatedAt'
  | 'publishedAt'
>
