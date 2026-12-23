'use client'

import { Suspense } from 'react'
import { ReminderEmailUnsubscribeCard } from '@/components/ReminderEmailUnsubscribeCard'
import authLayoutStyles from '../(auth)/layout.module.css'

/**
 * お知らせメール（メンテナンス通知・保険の満了通知）を止めるページ
 *
 * @remarks
 * お知らせメールのURL（`?token=&kind=`）からアクセスする公開ページ。
 * ログイン中・未ログインのどちらでも開ける。
 */
export default function UnsubscribePage() {
  return (
    <div className={authLayoutStyles.authLayout}>
      <div className={authLayoutStyles.authContainer}>
        <Suspense fallback={<div className="p-4">読み込み中...</div>}>
          <ReminderEmailUnsubscribeCard />
        </Suspense>
      </div>
    </div>
  )
}
