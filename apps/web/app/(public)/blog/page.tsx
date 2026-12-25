import type { Metadata } from 'next'
import { connection } from 'next/server'
import { BlogCardList } from '@/components/blog/BlogCardList'
import { getBlogs } from '@/lib/microcms/blog'
import { APP_NAME, SITE_URL } from '@/lib/statics'
import styles from './page.module.css'

export const metadata: Metadata = {
  title: `ブログ`,
  description: `${APP_NAME} のブログ。バイクメンテナンスや給油記録に関する情報をお届けします。`,
  openGraph: {
    url: `${SITE_URL}/blog`,
    title: `ブログ | ${APP_NAME}`,
    description: `${APP_NAME} のブログ。バイクメンテナンスや給油記録に関する情報をお届けします。`,
    images: ['/top_image_1.png'],
  },
  twitter: {
    title: `ブログ | ${APP_NAME}`,
    description: `${APP_NAME} のブログ。バイクメンテナンスや給油記録に関する情報をお届けします。`,
    images: ['/top_image_1.png'],
  },
  metadataBase: new URL(SITE_URL),
  alternates: {
    canonical: '/blog',
  },
}

/**
 * ブログ記事の一覧ページ
 *
 * @remarks
 * ビルド環境は microCMS に接続できないため、事前生成すると記事が0件になる。
 * リクエスト時に描画する。
 */
export default async function BlogPage() {
  await connection()
  const blogs = await getBlogs()

  return (
    <div className="public-page-container">
      <header className={styles.header}>
        <h1 className={styles.title}>ブログ</h1>
        <p className={styles.description}>
          バイクメンテナンスや給油記録に関する情報をお届けします。
        </p>
      </header>

      {blogs.length === 0 ? (
        <div className={styles.empty}>
          <p>現在、記事はありません。</p>
        </div>
      ) : (
        <BlogCardList blogs={blogs} />
      )}
    </div>
  )
}
