import Image from 'next/image'
import Link from 'next/link'
import { getBlogDates } from '@/lib/blog/date'
import type { BlogSummary } from '@/lib/microcms/types'
import styles from './BlogCardList.module.css'

function BlogPublishedDate({ blog }: Readonly<{ blog: BlogSummary }>) {
  const { publishedAt, publishedLabel } = getBlogDates(blog)

  return (
    <time className={styles.date} dateTime={publishedAt}>
      {publishedLabel}
    </time>
  )
}

/**
 * ブログ記事のカード一覧
 */
export function BlogCardList({
  blogs,
}: Readonly<{ blogs: readonly BlogSummary[] }>) {
  return (
    <ul className={styles.grid}>
      {blogs.map((blog) => (
        <li key={blog.id}>
          <Link href={`/blog/${blog.slug}`} className={styles.card}>
            {blog.eyecatch && (
              <div className={styles.eyecatch}>
                <Image
                  src={blog.eyecatch.url}
                  alt=""
                  fill
                  sizes="(max-width: 900px) 100vw, 360px"
                  style={{ objectFit: 'cover' }}
                  unoptimized
                />
              </div>
            )}
            <div className={styles.cardBody}>
              <p className={styles.cardTitle}>{blog.title}</p>
              <div className={styles.meta}>
                <BlogPublishedDate blog={blog} />
                {blog.keyword.length > 0 && (
                  <ul className={styles.keywords}>
                    {blog.keyword.map((kw) => (
                      <li key={kw} className={styles.keyword}>
                        {kw}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  )
}
