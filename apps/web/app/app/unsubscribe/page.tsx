'use client'

import { Suspense } from 'react'
import { MaintenanceReminderUnsubscribeCard } from '@/components/MaintenanceReminderUnsubscribeCard'
import authLayoutStyles from '../(auth)/layout.module.css'

/**
 * メンテナンスのお知らせメールを止めるページ
 *
 * @remarks
 * お知らせメールのURL（`?token=`）からアクセスする公開ページ。
 * ログイン中・未ログインのどちらでも開ける。
 */
export default function UnsubscribePage() {
  return (
    <div className={authLayoutStyles.authLayout}>
      <div className={authLayoutStyles.authContainer}>
        <Suspense fallback={<div className="p-4">読み込み中...</div>}>
          <MaintenanceReminderUnsubscribeCard />
        </Suspense>
      </div>
    </div>
  )
}
