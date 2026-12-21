import type { Metadata } from 'next'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { APP_NAME, SITE_URL } from '@/lib/statics'
import styles from './page.module.css'

export const metadata: Metadata = {
  title: `プライバシーポリシー`,
  description: `${APP_NAME}のプライバシーポリシーです。取得する情報や利用目的、第三者提供、広告配信とCookieの利用について説明します。`,
  openGraph: {
    url: `${SITE_URL}/privacy-policy`,
    title: `プライバシーポリシー | ${APP_NAME}`,
    description: `${APP_NAME}のプライバシーポリシーです。`,
    images: ['/top_image_1.png'],
  },
  twitter: {
    title: `プライバシーポリシー | ${APP_NAME}`,
    description: `${APP_NAME}のプライバシーポリシーです。`,
    images: ['/top_image_1.png'],
  },
  metadataBase: new URL(SITE_URL),
  alternates: {
    canonical: '/privacy-policy',
  },
}

const EXTERNAL_TRANSMISSIONS = [
  {
    serviceName: 'Google Analytics',
    recipient: 'Google LLC',
    information:
      '閲覧したページのURL、閲覧日時、本サービス内での操作内容、IPアドレス、端末やブラウザの情報、Cookie等の識別子',
    purpose: '利用状況の分析、サービス品質の改善',
    optOut: {
      title: '送信を無効にする方法',
      href: 'https://tools.google.com/dlpage/gaoptout?hl=ja',
      label: 'Google Analyticsオプトアウトアドオン',
    },
  },
  {
    serviceName: 'Google AdSense',
    recipient: 'Google LLC',
    information:
      '閲覧したページのURL、閲覧日時、広告の表示やクリックの情報、IPアドレス、端末やブラウザの情報、Cookie等の識別子',
    purpose: '広告の配信、広告の効果の測定',
    optOut: {
      title: 'パーソナライズド広告を無効にする方法',
      href: 'https://www.google.com/settings/ads',
      label: 'Googleの広告設定',
    },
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

export default function PrivacyPolicyPage() {
  return (
    <div className="public-page-container">
      <header className={styles.header}>
        <h1 className={styles.title}>プライバシーポリシー</h1>
        <p className={styles.description}>
          {APP_NAME}
          （以下「本サービス」）は、ユーザーの個人情報を適切に取り扱うことを重要な責務と考え、
          本プライバシーポリシーを定めます。
        </p>
        <p className={styles.note}>最終更新日: 2026年12月</p>
      </header>

      <div className={styles.content}>
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>1. 取得する情報</h2>
          <div className={styles.sectionBody}>
            <p>
              本サービスでは、アカウント作成や利用状況の把握のために以下の情報を取得する場合があります。
            </p>
            <ul className={styles.list}>
              <li>
                氏名、ニックネーム、メールアドレスなど登録時に入力した情報
              </li>
              <li>
                Googleアカウントでログインした場合に、Googleから提供されるメールアドレスおよび表示名
              </li>
              <li>
                バイクの登録情報、給油記録、メンテナンス履歴などサービス利用に伴う情報
              </li>
              <li>アクセスログ、端末情報、Cookie等の識別子などの技術情報</li>
              <li>お問い合わせ時に提供される情報</li>
            </ul>
          </div>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>2. 利用目的</h2>
          <div className={styles.sectionBody}>
            <p>取得した情報は以下の目的で利用します。</p>
            <ul className={styles.list}>
              <li>アカウントの作成・本人確認・ログイン機能の提供</li>
              <li>バイク管理・記録機能などサービス機能の提供と維持</li>
              <li>サービス品質の改善や利用状況の分析</li>
              <li>広告の配信および効果の測定</li>
              <li>不正利用の検知およびセキュリティ対策</li>
              <li>お問い合わせへの対応</li>
            </ul>
          </div>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>3. 第三者提供</h2>
          <div className={styles.sectionBody}>
            <p>
              取得した情報は、法令に基づく場合やユーザーの同意がある場合を除き、第三者へ提供しません。
            </p>
            <p>
              広告の配信や利用状況の分析のために、ユーザーのブラウザから外部の事業者へ直接送信される情報については、「5.
              広告の配信とCookieの利用」および「6.
              外部への情報送信」をご確認ください。
            </p>
          </div>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>4. 外部サービスの利用</h2>
          <div className={styles.sectionBody}>
            <p>
              本サービスは、認証・分析・データ保管・広告配信などの目的で外部サービスを利用する場合があります。
              これらのサービス提供者は、各社のプライバシーポリシーに従って情報を取り扱います。
            </p>
          </div>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>5. 広告の配信とCookieの利用</h2>
          <div className={styles.sectionBody}>
            <p>
              本サービスでは、第三者配信の広告サービス「Google
              AdSense」を利用して広告を表示する場合があります。
            </p>
            <ul className={styles.list}>
              <li>
                Googleなどの第三者配信事業者は、Cookieを使用して、ユーザーが本サービスや他のウェブサイトに過去にアクセスした際の情報に基づいて広告を配信します。
              </li>
              <li>
                Googleが広告Cookieを使用することにより、Googleおよびそのパートナーは、ユーザーが本サービスや他のウェブサイトにアクセスした際の情報に基づいて適切な広告を表示できます。
              </li>
              <li>
                Google以外の第三者配信事業者や広告ネットワークが配信する広告が表示される場合があります。対象となる事業者と各社のウェブサイトは、
                <ExternalLink href="https://support.google.com/adsense/answer/9012903?hl=ja">
                  Googleの広告技術パートナーの一覧
                </ExternalLink>
                で確認できます。
              </li>
            </ul>
            <p>
              ユーザーは、
              <ExternalLink href="https://www.google.com/settings/ads">
                Googleの広告設定
              </ExternalLink>
              でパーソナライズド広告を無効にできます。Google以外の第三者配信事業者がパーソナライズド広告に使用するCookieは、各社のウェブサイトまたは
              <ExternalLink href="https://www.aboutads.info/choices/">
                www.aboutads.info
              </ExternalLink>
              で無効にできます。
            </p>
          </div>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>6. 外部への情報送信</h2>
          <div className={styles.sectionBody}>
            <p>
              本サービスを利用すると、ユーザーのブラウザから以下の事業者へ情報が送信される場合があります。
            </p>
            {EXTERNAL_TRANSMISSIONS.map((transmission) => (
              <div key={transmission.serviceName}>
                <h3 className={styles.subTitle}>{transmission.serviceName}</h3>
                <ul className={styles.list}>
                  <li>送信先: {transmission.recipient}</li>
                  <li>送信される情報: {transmission.information}</li>
                  <li>利用目的: {transmission.purpose}</li>
                  <li>
                    {transmission.optOut.title}:{' '}
                    <ExternalLink href={transmission.optOut.href}>
                      {transmission.optOut.label}
                    </ExternalLink>
                  </li>
                </ul>
              </div>
            ))}
            <p>
              送信された情報は、
              <ExternalLink href="https://policies.google.com/privacy?hl=ja">
                Googleのプライバシーポリシー
              </ExternalLink>
              に従って取り扱われます。詳しくは「
              <ExternalLink href="https://policies.google.com/technologies/partner-sites?hl=ja">
                Googleのサービスを使用するサイトやアプリから収集した情報のGoogleによる使用
              </ExternalLink>
              」をご覧ください。
            </p>
          </div>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>7. 情報の管理</h2>
          <p className={styles.sectionBody}>
            本サービスは、取得した情報の漏えいや改ざんを防ぐため、アクセス制御や暗号化などの合理的な安全対策を講じます。
          </p>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>8. 保管期間</h2>
          <p className={styles.sectionBody}>
            取得した情報は、利用目的の達成に必要な期間保管し、不要となった場合には適切な方法で削除します。
          </p>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>9. ユーザーの権利</h2>
          <div className={styles.sectionBody}>
            <p>
              ユーザーは、自己の情報について開示・訂正・削除等を求めることができます。
              具体的な手続きは
              <Link className={styles.link} href="/contact">
                お問い合わせ
              </Link>
              からご連絡ください。
            </p>
          </div>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>10. ポリシーの変更</h2>
          <p className={styles.sectionBody}>
            本プライバシーポリシーは、法令やサービス内容の変更に応じて改定されることがあります。
            重要な変更がある場合は、本サービス上で告知します。
          </p>
        </section>
      </div>
    </div>
  )
}
