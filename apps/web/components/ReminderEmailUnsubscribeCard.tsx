'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { ApiV1Error } from '@repo/shared-domain'
import {
  REMINDER_EMAIL_KINDS,
  type ReminderEmailKind,
} from '@repo/shared-types'
import { BaseCard } from '@repo/ui/baseCard'
import { Button } from '@repo/ui/button'
import { ErrorMessage } from '@repo/ui/errorMessage'
import { apiPostPublic } from '@/lib/api/client'
import styles from './ReminderEmailUnsubscribeCard.module.css'

const CARD_TITLE = 'お知らせメールの停止'

/** 種類ごとの文言 */
const KIND_TEXTS: Record<
  ReminderEmailKind,
  { description: string; stopped: string }
> = {
  maintenance: {
    description: '点検時期をお知らせするメールを止めます。',
    stopped: 'メンテナンスのお知らせメールを止めました。',
  },
  insurance: {
    description: '保険の満了が近いことをお知らせするメールを止めます。',
    stopped: '保険の満了のお知らせメールを止めました。',
  },
}

/** URLの kind を種類に変換する。省略時はメンテナンス通知。知らない値は null */
const parseKind = (value: string | null): ReminderEmailKind | null => {
  if (value === null) return 'maintenance'
  return REMINDER_EMAIL_KINDS.find((kind) => kind === value) ?? null
}

/**
 * お知らせメール（メンテナンス通知・保険の満了通知）を止めるカード
 *
 * @remarks
 * お知らせメールに記載されたURL（`?token=&kind=`）からアクセスされる。
 * kind がなければメンテナンス通知のメールを止める。
 * メールクライアントのリンク先読み込みで止まらないよう、ボタン押下で止める。
 */
export function ReminderEmailUnsubscribeCard() {
  const searchParams = useSearchParams()
  const token = searchParams.get('token')
  const kind = parseKind(searchParams.get('kind'))

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isStopped, setIsStopped] = useState(false)

  const handleStop = async () => {
    if (!token || !kind) return
    setLoading(true)
    setError(null)

    try {
      await apiPostPublic(
        `/api/v1/user/notification-settings/unsubscribe?token=${encodeURIComponent(token)}&kind=${kind}`,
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

  if (!token || !kind) {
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
          <p role="status">{KIND_TEXTS[kind].stopped}</p>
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
        {KIND_TEXTS[kind].description}
        ログインは不要です。アプリ内のお知らせの設定は変わりません。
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
