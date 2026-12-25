import Image from 'next/image'
import Link from 'next/link'
import type { BlogSummary } from '@/lib/microcms/types'
import styles from './BlogCardList.module.css'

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
                <time
                  className={styles.date}
                  dateTime={blog.publishedAt ?? blog.createdAt}
                >
                  {new Date(
                    blog.publishedAt ?? blog.createdAt
                  ).toLocaleDateString('ja-JP', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })}
                </time>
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
