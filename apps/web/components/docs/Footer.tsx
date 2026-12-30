'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { APP_NAME, GOOGLE_QA_FORM_URL } from '@/lib/statics'
import styles from './Footer.module.css'

const FOOTER_LINKS = [
  { href: '/about', label: 'このアプリについて' },
  { href: '/blog', label: 'ブログ' },
  { href: '/moped-test', label: '原付免許試験の練習問題' },
  { href: '/faq', label: 'よくある質問' },
  { href: '/pricing', label: '料金プラン' },
  { href: '/docs/mcp', label: 'MCP セットアップ' },
  { href: '/release-note', label: 'リリースノート' },
  { href: '/contact', label: '運営者情報・お問い合わせ' },
  { href: '/privacy-policy', label: 'プライバシーポリシー' },
] as const

export function Footer() {
  const pathname = usePathname()

  if (pathname === '/api-doc') {
    return null
  }

  return (
    <footer className={styles.footer}>
      <div className={styles.about}>
        <p className={styles.siteName}>{APP_NAME}</p>
        <p>
          バイクの給油・メンテナンス・ツーリングを記録するWebアプリと、バイクに乗る人に向けた記事を公開しています。
        </p>
        <Link
          href={GOOGLE_QA_FORM_URL}
          target="_blank"
          rel="noreferrer"
          className={styles.feedbackLink}
          aria-label="アンケートを新しいタブで開く"
        >
          ご意見・ご要望はこちら
        </Link>
      </div>
      <nav aria-label="フッターナビゲーション">
        <ul className={styles.linkList}>
          {FOOTER_LINKS.map((link) => (
            <li key={link.href}>
              <Link href={link.href} className={styles.link}>
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </footer>
  )
}
