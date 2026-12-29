'use client'

import { useRouter } from 'next/navigation'
import type { ReactNode } from 'react'
import { Button } from '@repo/ui/button'
import { useAuth } from '@/lib/hooks/useAuth'
import styles from './ParkingGuestGate.module.css'

/**
 * ゲストには、駐車場さがしの画面の代わりに登録の案内を出す
 *
 * @remarks
 * 入口のリンクは無効にしているため、URLを直接開いたときだけ表示される。
 */
export function ParkingGuestGate({ children }: { children: ReactNode }) {
  const { isGuest } = useAuth()
  const router = useRouter()

  if (!isGuest) return children

  return (
    <div className={styles.container}>
      <h1 className={styles.title}>アカウントの登録が必要です</h1>
      <p className={styles.text}>
        駐車場さがしは、ゲストでは使えません。登録すると、近くの駐車場を探したり、置けたかどうかを報告したりできます。
      </p>
      <Button variant="cloud" onClick={() => router.push('/app/home')}>
        ホームに戻る
      </Button>
    </div>
  )
}
