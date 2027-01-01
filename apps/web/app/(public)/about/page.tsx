import type { Metadata } from 'next'
import Link from 'next/link'
import { FeatureVideo } from '@/components/lp/FeatureVideo'
import { APP_NAME, SITE_URL } from '@/lib/statics'
import styles from './page.module.css'

export const metadata: Metadata = {
  title: `このアプリについて`,
  description: `${APP_NAME} は、バイクのメンテナンス管理を簡単に行うためのアプリです。バイク登録・給油記録・メンテナンス履歴の機能を紹介します。`,
  openGraph: {
    type: 'website',
    locale: 'ja_JP',
    url: `${SITE_URL}/about`,
    title: `このアプリについて | ${APP_NAME}`,
    description: `${APP_NAME} は、バイクのメンテナンス管理を簡単に行うためのアプリです。バイク登録・給油記録・メンテナンス履歴の機能を紹介します。`,
    siteName: APP_NAME,
    images: ['/top_image_1.png'],
  },
  twitter: {
    title: `このアプリについて | ${APP_NAME}`,
    description: `${APP_NAME} は、バイクのメンテナンス管理を簡単に行うためのアプリです。`,
    images: ['/top_image_1.png'],
  },
  metadataBase: new URL(SITE_URL),
  alternates: {
    canonical: '/about',
  },
}

type FeatureDetail = {
  id: string
  title: string
  items: string[]
  /** 操作動画。ある機能は動画と並べて大きく紹介する */
  video?: { src: string; poster: string }
}

type FeatureShowcase = FeatureDetail & Required<Pick<FeatureDetail, 'video'>>

const featureDetails: readonly FeatureDetail[] = [
  {
    id: 'feature-fuel',
    title: '給油・燃費の記録',
    items: [
      'ODO・給油量・支払金額の3項目を入れるだけで記録',
      'スマホでは専用のテンキーで続けて入力でき、区間距離・燃費・単価もその場で確認',
      '燃費の推移をグラフで確認',
      '過去の記録は、あとから編集・削除できる',
    ],
    video: {
      src: '/videos/lp/fuel-log.webm',
      poster: '/videos/lp/fuel-log.jpg',
    },
  },
  {
    id: 'feature-touring',
    title: 'ツーリング記録',
    items: [
      '出発から到着まで、寄った場所と休憩を走った順に記録',
      '道のりを飛び石で表示し、移動時間や長居した場所がひと目でわかる',
      '立ち寄った地点を地図で確認し、Googleマップで経路を開ける',
      'ツーリングプランを作っておき、当日はプランから記録を始められる',
    ],
    video: {
      src: '/videos/lp/touring-journey.webm',
      poster: '/videos/lp/touring-journey.jpg',
    },
  },
  {
    id: 'feature-garage',
    title: 'バイク登録とガレージ管理',
    items: [
      'メーカー・モデル・年式・走行距離などの基本情報を保存',
      '複数台のバイクを切り替えて管理',
      '自賠責・任意保険の契約を登録し、満了が近づくとお知らせ',
    ],
  },
  {
    id: 'feature-maintenance',
    title: 'メンテナンス履歴と通知',
    items: [
      '実施日・走行距離・整備した項目・メモを記録',
      '点検間隔（走行距離・期間）から、次の点検時期を項目ごとに計算',
      '時期が近づいたときと過ぎたときに、アプリ内とメールでお知らせ',
      '点検間隔とお知らせの有無は、愛車ごと・項目ごとに変更できる',
    ],
  },
]

const featureShowcases = featureDetails.filter(
  (feature): feature is FeatureShowcase => feature.video !== undefined
)
const featureCards = featureDetails.filter(
  (feature) => feature.video === undefined
)

function FeatureItems({ items }: { items: string[] }) {
  return (
    <ul className={styles.featureDetailItems}>
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  )
}

export default function AboutPage() {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>このアプリについて</h1>
        <p className={styles.description}>
          {APP_NAME} は、バイクのメンテナンス管理を簡単に行うためのアプリです。
        </p>
      </header>

      <section className={styles.missionSection}>
        <h2 className={styles.sectionTitle}>ミッション</h2>
        <p className={styles.missionText}>
          バイクに乗る時間をもっと楽しく。{APP_NAME}{' '}
          は、記録の手間を最小化し、メンテナンスの見通しを立てやすくすることで、ライダーが走ることに集中できる環境を目指しています。
        </p>
      </section>

      <section className={styles.featuresSection}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>機能詳細</h2>
          <p className={styles.sectionDescription}>
            各機能の操作の流れと記録できる情報を紹介します。
          </p>
        </div>
        <div className={styles.showcaseList}>
          {featureShowcases.map((feature, index) => (
            <div
              key={feature.id}
              id={feature.id}
              className={`${styles.featureDetail} ${styles.showcase} ${index % 2 === 1 ? styles.showcaseReverse : ''}`}
            >
              <div className={styles.showcaseText}>
                <h3 className={styles.featureDetailTitle}>{feature.title}</h3>
                <FeatureItems items={feature.items} />
              </div>
              <div className={styles.showcasePhone}>
                <FeatureVideo
                  src={feature.video.src}
                  poster={feature.video.poster}
                />
              </div>
            </div>
          ))}
        </div>
        <div className={styles.featureDetailGrid}>
          {featureCards.map((feature) => (
            <div
              key={feature.id}
              id={feature.id}
              className={styles.featureDetail}
            >
              <h3 className={styles.featureDetailTitle}>{feature.title}</h3>
              <FeatureItems items={feature.items} />
            </div>
          ))}
        </div>
      </section>

      <section className={styles.ctaSection}>
        <p className={styles.ctaText}>まずは無料で試してみましょう。</p>
        <Link
          className={styles.ctaButton}
          href="/app/login"
          target="_blank"
          rel="noreferrer"
        >
          ログインして使ってみる
        </Link>
      </section>
    </div>
  )
}
