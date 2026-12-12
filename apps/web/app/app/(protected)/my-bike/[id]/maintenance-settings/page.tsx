'use client'

import { useParams, useRouter } from 'next/navigation'
import { useState } from 'react'
import { ApiV1Error } from '@repo/shared-domain'
import type { MaintenanceItem } from '@repo/shared-types'
import { Button } from '@repo/ui/button'
import styles from './page.module.css'
import { MaintenanceSettingEditModal } from '@/components/maintenance-setting/MaintenanceSettingEditModal'
import { MaintenanceSettingList } from '@/components/maintenance-setting/MaintenanceSettingList'
import { withAuth } from '@/lib/hoc/withAuth'
import { useCanEditMaintenanceSetting } from '@/lib/hooks/useCanEditMaintenanceSetting'
import { useMaintenanceItems } from '@/lib/hooks/useMaintenanceItems'

function MaintenanceSettingsPage() {
  const params = useParams()
  const router = useRouter()
  const bikeId = params.id as string
  const { data, error, isLoading } = useMaintenanceItems(bikeId)
  const {
    canEdit,
    deniedMessage,
    isLoading: isProfileLoading,
  } = useCanEditMaintenanceSetting()
  const [editingType, setEditingType] = useState<
    MaintenanceItem['type'] | null
  >(null)

  const backButton = (
    <Button
      onClick={() => router.push(`/app/my-bike/${bikeId}/maintenance-logs`)}
      variant="cloud"
    >
      ← 戻る
    </Button>
  )

  if (isLoading && !data) {
    return (
      <div className={styles.page}>
        <div className={styles.loadingBox}>
          <p className={styles.loadingText}>読み込み中...</p>
        </div>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className={styles.page}>
        <div className={styles.topBar}>{backButton}</div>
        <div className={styles.errorBox}>
          <h1 className={styles.errorTitle}>エラー</h1>
          <p className={styles.errorMessage}>
            {error instanceof ApiV1Error
              ? error.message
              : 'メンテナンス項目の取得に失敗しました'}
          </p>
        </div>
      </div>
    )
  }

  // 保存後の再取得で最新の値を表示するため、種別だけを保持して項目は一覧から引く
  const editingItem =
    data.maintenanceItems.find((item) => item.type === editingType) ?? null

  return (
    <div className={styles.page}>
      {editingItem && (
        <MaintenanceSettingEditModal
          key={editingItem.type}
          bikeId={bikeId}
          item={editingItem}
          onClose={() => setEditingType(null)}
        />
      )}

      <div className={styles.topBar}>{backButton}</div>

      <h1 className={styles.title}>点検間隔の設定</h1>

      {!canEdit && !isProfileLoading && (
        <p className={styles.notice} role="note">
          {deniedMessage}
        </p>
      )}
      {canEdit && (
        <p className={styles.description}>
          項目をタップすると、このバイクの点検間隔と通知を変更できます。
        </p>
      )}

      <MaintenanceSettingList
        items={data.maintenanceItems}
        canEdit={canEdit}
        onSelect={(item) => setEditingType(item.type)}
      />
    </div>
  )
}

export default withAuth(MaintenanceSettingsPage)
