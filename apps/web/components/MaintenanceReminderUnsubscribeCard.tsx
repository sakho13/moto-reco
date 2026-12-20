'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { ApiV1Error } from '@repo/shared-domain'
import { BaseCard } from '@repo/ui/baseCard'
import { Button } from '@repo/ui/button'
import { ErrorMessage } from '@repo/ui/errorMessage'
import styles from './MaintenanceReminderUnsubscribeCard.module.css'
import { apiPostPublic } from '@/lib/api/client'

const CARD_TITLE = 'お知らせメールの停止'

/**
 * メンテナンスのお知らせメールを止めるカード
 *
 * @remarks
 * お知らせメールに記載されたURL（`?token=`）からアクセスされる。
 * メールクライアントのリンク先読み込みで止まらないよう、ボタン押下で止める。
 */
export function MaintenanceReminderUnsubscribeCard() {
  const searchParams = useSearchParams()
  const token = searchParams.get('token')

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isStopped, setIsStopped] = useState(false)

  const handleStop = async () => {
    if (!token) return
    setLoading(true)
    setError(null)

    try {
      await apiPostPublic(
        `/api/v1/user/notification-settings/unsubscribe?token=${encodeURIComponent(token)}`,
        {}
      )
      setIsStopped(true)
    } catch (err) {
      setError(
        err instanceof ApiV1Error
          ? err.message
          : 'メールを止められませんでした。もう一度お試しください。'
      )
    } finally {
      setLoading(false)
    }
  }

  if (!token) {
    return (
      <BaseCard title={CARD_TITLE}>
        <ErrorMessage>
          URLが正しくありません。メール本文のリンクからアクセスしてください。
        </ErrorMessage>
      </BaseCard>
    )
  }

  if (isStopped) {
    return (
      <BaseCard
        title={CARD_TITLE}
        footer={
          <p>
            MotoRecoの利用をやめるときは
            <Link href="/app/profile/account">退会の手続きへ</Link>
          </p>
        }
      >
        <div className="flex flex-col gap-4 text-sm">
          <p role="status">メンテナンスのお知らせメールを止めました。</p>
          <p>
            もう一度受け取りたいときは、
            <Link href="/app/profile/notifications" className={styles.link}>
              通知設定
            </Link>
            でオンに戻せます。
          </p>
        </div>
      </BaseCard>
    )
  }

  return (
    <BaseCard title={CARD_TITLE}>
      {error && (
        <div className="pb-2">
          <ErrorMessage>{error}</ErrorMessage>
        </div>
      )}
      <p className="text-sm pb-4">
        点検時期をお知らせするメールを止めます。ログインは不要です。アプリ内のお知らせの設定は変わりません。
      </p>
      <Button
        variant="primary"
        size="lg"
        fullWidth
        loading={loading}
        onClick={handleStop}
      >
        メールを止める
      </Button>
    </BaseCard>
  )
}
