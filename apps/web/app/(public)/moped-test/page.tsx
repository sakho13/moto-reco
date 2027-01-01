import type { Metadata } from 'next'
import { connection } from 'next/server'
import { getMopedTestQuestionSet } from '@/lib/moped-test/questions'
import { APP_NAME, SITE_URL } from '@/lib/statics'
import { ExamGuide } from './ExamGuide'
import { MopedTestClient } from './MopedTestClient'
import styles from './page.module.css'
import { QuestionCatalog } from './QuestionCatalog'

const TITLE = '原付免許試験の練習問題'
const DESCRIPTION =
  '原付免許の学科試験を、本番の文章問題と同じ46問の○×形式で練習できます。全問の解説と、試験の概要、二段階右折や合図など間違えやすいポイントもまとめています。登録は不要です。'

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  keywords: [
    '原付',
    '原動機付自転車',
    '電動キックボード',
    '免許',
    '模擬試験',
    '免許テスト',
    'モペット',
  ],
  openGraph: {
    url: `${SITE_URL}/moped-test`,
    title: `${TITLE} | ${APP_NAME}`,
    description: DESCRIPTION,
    images: ['/top_image_1.png'],
  },
  twitter: {
    title: `${TITLE} | ${APP_NAME}`,
    description: DESCRIPTION,
    images: ['/top_image_1.png'],
  },
  metadataBase: new URL(SITE_URL),
  alternates: {
    canonical: '/moped-test',
  },
}

const REFERENCES = [
  {
    label: '道路交通法（e-Gov 法令検索）',
    href: 'https://laws.e-gov.go.jp/law/335AC0000000105',
  },
  {
    label: '道路交通法施行令（e-Gov 法令検索）',
    href: 'https://laws.e-gov.go.jp/law/335CO0000000270',
  },
  {
    label: '道路交通法施行規則（e-Gov 法令検索）',
    href: 'https://laws.e-gov.go.jp/law/335M50000002060',
  },
  {
    label: '交通の方法に関する教則（警察庁、PDF）',
    href: 'https://www.npa.go.jp/bureau/traffic/20261106kyousoku.pdf',
  },
  {
    label: '学科試験の出題数と配点に関する通達（警察庁、PDF）',
    href: 'https://www.npa.go.jp/laws/notification/koutuu/menkyo/menkyo20230330_46.pdf',
  },
  {
    label: '原付免許試験の案内（香川県警察）',
    href: 'https://www.pref.kagawa.lg.jp/police/ksmenkyo/menkyo/shiken/gentsuki2.html',
  },
  {
    label: '原付免許試験の案内（愛知県警察、PDF）',
    href: 'https://www.pref.aichi.jp/police/menkyo/tetsuzuki/menkyoshiken/images/gentuki.pdf',
  },
  {
    label: '新基準原付の案内（警察庁、PDF）',
    href: 'https://www.npa.go.jp/publications/booklet/20250403poster.pdf',
  },
] as const

/**
 * 原付免許の学科試験の練習ページ
 *
 * @remarks
 * 出題する問題と順番はアクセスのたびに変わるため、リクエスト時に描画する。
 */
export default async function MopedTestPage() {
  await connection()

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1>{TITLE}</h1>
        <p>
          原付免許の学科試験を、○×形式で練習できます。問題はアクセスするたびに入れ替わり、最後まで答えると採点結果と解説を確認できます。
        </p>
      </header>

      <MopedTestClient questionSet={getMopedTestQuestionSet()} />

      <ExamGuide />

      <QuestionCatalog />

      <section className={styles.guideSection} aria-labelledby="references">
        <h2 id="references" className={styles.guideTitle}>
          参考資料
        </h2>
        <p>
          試験の概要とルールの説明は、次の資料をもとにしています（2026年12月30日に確認）。
        </p>
        <ul className={styles.referenceList}>
          {REFERENCES.map(({ label, href }) => (
            <li key={href}>
              <a
                className={styles.link}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
        <p className={styles.guideNote}>
          この練習問題は、実際の試験に出る問題を示すものではありません。イラスト問題は収録していません。
        </p>
      </section>
    </main>
  )
}
