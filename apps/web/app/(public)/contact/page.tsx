import type { Metadata } from 'next'
import Link from 'next/link'
import type { ReactNode } from 'react'
import {
  APP_NAME,
  GOOGLE_QA_FORM_URL,
  OPERATOR_GITHUB_URL,
  OPERATOR_NAME,
  OPERATOR_SITE_URL,
  SITE_URL,
} from '@/lib/statics'
import styles from './page.module.css'

export const metadata: Metadata = {
  title: `運営者情報・お問い合わせ`,
  description: `${APP_NAME}の運営者情報とお問い合わせ方法をご案内します。`,
  openGraph: {
    url: `${SITE_URL}/contact`,
    title: `運営者情報・お問い合わせ | ${APP_NAME}`,
    description: `${APP_NAME}の運営者情報とお問い合わせ方法をご案内します。`,
    images: ['/top_image_1.png'],
  },
  twitter: {
    title: `運営者情報・お問い合わせ | ${APP_NAME}`,
    description: `${APP_NAME}の運営者情報とお問い合わせ方法をご案内します。`,
    images: ['/top_image_1.png'],
  },
  metadataBase: new URL(SITE_URL),
  alternates: {
    canonical: '/contact',
  },
}

const OPERATOR_INFO = [
  { label: 'サイト名', value: APP_NAME },
  { label: 'URL', value: SITE_URL, href: SITE_URL },
  { label: '運営者', value: OPERATOR_NAME },
  {
    label: 'サービス内容',
    value:
      'バイクのメンテナンス履歴・給油記録・整備スケジュール・ツーリング記録などを一元管理できるWebアプリの提供',
  },
] as const

function ExternalLink({
  href,
  children,
}: Readonly<{ href: string; children: ReactNode }>) {
  return (
    <a
      className={styles.link}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
    >
      {children}
    </a>
  )
}

export default function ContactPage() {
  return (
    <div className="public-page-container">
      <header className={styles.header}>
        <h1 className={styles.title}>運営者情報・お問い合わせ</h1>
        <p className={styles.description}>
          {APP_NAME}
          （以下「本サービス」）の運営者情報と、お問い合わせの方法をご案内します。
        </p>
      </header>

      <div className={styles.content}>
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>運営者情報</h2>
          <dl className={styles.infoList}>
            {OPERATOR_INFO.map((info) => (
              <div key={info.label} className={styles.infoRow}>
                <dt className={styles.infoLabel}>{info.label}</dt>
                <dd className={styles.infoValue}>
                  {'href' in info ? (
                    <ExternalLink href={info.href}>{info.value}</ExternalLink>
                  ) : (
                    info.value
                  )}
                </dd>
              </div>
            ))}
            <div className={styles.infoRow}>
              <dt className={styles.infoLabel}>個人情報の取り扱い</dt>
              <dd className={styles.infoValue}>
                <Link className={styles.link} href="/privacy-policy">
                  プライバシーポリシー
                </Link>
              </dd>
            </div>
          </dl>
        </section>

        <section
          id="operator"
          className={`${styles.section} ${styles.operator}`}
          aria-labelledby="operator-heading"
        >
          <h2 id="operator-heading" className={styles.sectionTitle}>
            運営者について
          </h2>
          <div className={styles.sectionBody}>
            <p>
              {OPERATOR_NAME}
              は、普通自動二輪免許を持つ個人開発者です。{APP_NAME}
              の開発・運営と、ブログ記事の作成を個人で行っています。
            </p>
            <ul className={styles.list}>
              <li>
                <ExternalLink href={OPERATOR_SITE_URL}>個人サイト</ExternalLink>
              </li>
              <li>
                <ExternalLink href={OPERATOR_GITHUB_URL}>GitHub</ExternalLink>
              </li>
            </ul>
          </div>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>お問い合わせ</h2>
          <div className={styles.sectionBody}>
            <p>
              本サービスに関するご質問・ご意見・不具合のご報告は、以下のお問い合わせフォームからお送りください。
            </p>
            <p>
              <ExternalLink href={GOOGLE_QA_FORM_URL}>
                お問い合わせフォーム（Googleフォーム）
              </ExternalLink>
            </p>
            <ul className={styles.list}>
              <li>
                個人で運営しているため、返信までにお時間をいただく場合や、内容によってはお返事できない場合があります。
              </li>
              <li>
                アカウントに関するお問い合わせの際は、本サービスに登録しているメールアドレスを記載してください。
              </li>
              <li>
                お問い合わせでいただいた情報は、お問い合わせへの対応およびサービスの改善のために利用します。詳しくは
                <Link className={styles.link} href="/privacy-policy">
                  プライバシーポリシー
                </Link>
                をご確認ください。
              </li>
            </ul>
          </div>
        </section>
      </div>
    </div>
  )
}
