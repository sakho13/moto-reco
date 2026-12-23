import Link from 'next/link'
import { getCurrentYear } from '@repo/shared-utils'
import { BaseCard } from '@repo/ui/baseCard'
import { APP_VERSION, GOOGLE_QA_FORM_URL } from '@/lib/statics'

export function FooterCard() {
  const year = getCurrentYear()
  return (
    <BaseCard title="MotoReco">
      <div className="flex flex-col items-center gap-3 text-center">
        <Link
          href={GOOGLE_QA_FORM_URL}
          target="_blank"
          rel="noreferrer"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            padding: 'var(--spacing-2) var(--spacing-5)',
            borderRadius: '999px',
            background: 'var(--color-product)',
            color: 'var(--color-productInk)',
            fontSize: 'var(--font-size-sm)',
            fontWeight: 'var(--font-weight-medium)',
            textDecoration: 'none',
          }}
          aria-label="アンケートを新しいタブで開く"
        >
          ご意見・ご要望はこちら
        </Link>

        <div className="flex flex-col items-center gap-2 sm:flex-row sm:gap-4">
          <Link
            href="/privacy-policy"
            target="_blank"
            rel="noreferrer"
            className="text-sm underline"
            aria-label="プライバシーポリシーを新しいタブで開く"
          >
            プライバシーポリシー
          </Link>
          <Link
            href="/contact"
            target="_blank"
            rel="noreferrer"
            className="text-sm underline"
            aria-label="運営者情報・お問い合わせを新しいタブで開く"
          >
            運営者情報・お問い合わせ
          </Link>
        </div>

        <div className="flex flex-col items-center gap-2 sm:flex-row sm:gap-4">
          <p className="m-0 text-sm">Created by SaKho</p>
          <p className="m-0 text-sm">@{year} MotoReco</p>
          <p className="m-0 text-sm opacity-70">ver {APP_VERSION}</p>
        </div>
      </div>
    </BaseCard>
  )
}
