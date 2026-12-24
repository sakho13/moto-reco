'use client'

import { SquareParking } from 'lucide-react'
import Link from 'next/link'
import { useAuth } from '@/lib/hooks/useAuth'
import styles from './NearbyParkingLink.module.css'

/**
 * 駐車場さがしへの入口。ゲストには、押せない状態で表示する
 */
export function NearbyParkingLink({ label }: { label: string }) {
  const { isGuest } = useAuth()
  const content = (
    <>
      <SquareParking size={20} aria-hidden="true" />
      {label}
    </>
  )

  if (isGuest) {
    return (
      <div>
        <button type="button" className={styles.link} disabled>
          {content}
        </button>
        <p className={styles.note}>アカウントを登録すると使えます</p>
      </div>
    )
  }
  return (
    <Link href="/app/parking" className={styles.link}>
      {content}
    </Link>
  )
}
