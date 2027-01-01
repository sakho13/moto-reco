import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { BlogCardList } from '@/components/blog/BlogCardList'
import { getBlogDates } from '@/lib/blog/date'
import { buildBlogPostingJsonLd } from '@/lib/blog/jsonLd'
import { findAdjacentBlogs, selectRelatedBlogs } from '@/lib/blog/related'
import { parseHeadings } from '@/lib/blog/toc'
import { getBlogBySlug, getBlogs } from '@/lib/microcms/blog'
import {
  APP_NAME,
  OPERATOR_NAME,
  OPERATOR_PROFILE_PATH,
  SITE_URL,
} from '@/lib/statics'
import { BlogToc } from './BlogToc'
import styles from './page.module.css'

export const revalidate = 300

type Props = {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const blog = await getBlogBySlug(slug)

  if (!blog) {
    return { title: 'ブログ記事が見つかりません' }
  }

  const title = blog.seoTitle || blog.title
  const keywords = blog.tags
    ? blog.tags.split(',').map((v) => v.trim())
    : undefined

  return {
    title,
    description: blog.seoDescription ?? undefined,
    keywords,
    openGraph: {
      url: `${SITE_URL}/blog/${slug}`,
      title: `${title} | ${APP_NAME}`,
      images: blog.eyecatch ? [blog.eyecatch.url] : ['/top_image_1.png'],
    },
    twitter: {
      title: `${title} | ${APP_NAME}`,
      images: blog.eyecatch ? [blog.eyecatch.url] : ['/top_image_1.png'],
    },
    metadataBase: new URL(SITE_URL),
    alternates: {
      canonical: `/blog/${slug}`,
    },
  }
}

export default async function BlogDetailPage({ params }: Props) {
  const { slug } = await params
  const [blog, blogs] = await Promise.all([getBlogBySlug(slug), getBlogs()])

  if (!blog) {
    notFound()
  }

  const relatedBlogs = selectRelatedBlogs(slug, blogs)
  const { newer, older } = findAdjacentBlogs(slug, blogs)

  const { headings, contentHtml } = parseHeadings(blog.content)
  const dates = getBlogDates(blog)

  return (
    <div className="public-page-container">
      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: 構造化データの JSON を埋め込む。`<` はエスケープ済み
        dangerouslySetInnerHTML={{ __html: buildBlogPostingJsonLd(blog) }}
      />
      {blog.eyecatch && (
        <div className={styles.eyecatch}>
          <Image
            src={blog.eyecatch.url}
            alt=""
            fill
            sizes="(max-width: 900px) 100vw, 960px"
            style={{ objectFit: 'cover' }}
            priority
            unoptimized
          />
        </div>
      )}
      <article className={styles.article}>
        <header className={styles.header}>
          <h1 className={styles.articleTitle}>{blog.title}</h1>
          <div className={styles.meta}>
            <span className={styles.date}>
              公開日{' '}
              <time dateTime={dates.publishedAt}>{dates.publishedLabel}</time>
            </span>
            {dates.updated && (
              <span className={styles.date}>
                更新日{' '}
                <time dateTime={dates.updated.at}>{dates.updated.label}</time>
              </span>
            )}
            <span className={styles.date}>
              著者{' '}
              <Link
                href={OPERATOR_PROFILE_PATH}
                className={styles.author}
                rel="author"
              >
                {OPERATOR_NAME}
              </Link>
            </span>
            {blog.keyword.length > 0 && (
              <ul className={styles.keywords}>
                {blog.keyword.map((kw: string) => (
                  <li key={kw} className={styles.keyword}>
                    {kw}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </header>

        <BlogToc headings={headings} />

        <div
          className={styles.content}
          // biome-ignore lint/security/noDangerouslySetInnerHtml: microCMS で管理者が書いた記事本文の HTML を表示する
          dangerouslySetInnerHTML={{ __html: contentHtml }}
        />
      </article>

      {(newer || older) && (
        <nav className={styles.adjacent} aria-label="前後の記事">
          {older && (
            <Link href={`/blog/${older.slug}`} className={styles.adjacentLink}>
              <span className={styles.adjacentLabel}>← 前の記事</span>
              <span className={styles.adjacentTitle}>{older.title}</span>
            </Link>
          )}
          {newer && (
            <Link
              href={`/blog/${newer.slug}`}
              className={`${styles.adjacentLink} ${styles.adjacentNewer}`}
            >
              <span className={styles.adjacentLabel}>次の記事 →</span>
              <span className={styles.adjacentTitle}>{newer.title}</span>
            </Link>
          )}
        </nav>
      )}

      {relatedBlogs.length > 0 && (
        <section className={styles.related} aria-labelledby="related-heading">
          <h2 id="related-heading" className={styles.relatedTitle}>
            関連記事
          </h2>
          <BlogCardList blogs={relatedBlogs} />
        </section>
      )}
    </div>
  )
}
