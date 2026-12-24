'use client'

import { useRouter } from 'next/navigation'
import { Button } from '@repo/ui/button'
import { ModalBase } from '@/components/common/ModalBase'
import { useAuth } from '@/lib/hooks/useAuth'
import styles from './ParkingNoticeModal.module.css'

/**
 * ゲストが報告・登録をしようとしたときの案内
 */
export function ParkingGuestModal({ onClose }: { onClose: () => void }) {
  const { signOut } = useAuth()
  const router = useRouter()

  return (
    <ModalBase
      title="アカウントの登録が必要です"
      onClose={onClose}
      layout="sheet"
    >
      <div className={styles.content}>
        <p className={styles.text}>
          場所の登録と報告には、アカウントの登録が必要です。検索と閲覧は、ゲストのまま使えます。
        </p>
        <Button
          fullWidth
          onClick={async () => {
            await signOut()
            router.push('/app/register')
          }}
        >
          ログアウトして本登録する
        </Button>
        <Button variant="cloud" fullWidth onClick={onClose}>
          あとで
        </Button>
      </div>
    </ModalBase>
  )
}
