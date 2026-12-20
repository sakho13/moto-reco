'use client'

import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { ApiV1Error } from '@repo/shared-domain'
import type { MaintenanceItem } from '@repo/shared-types'
import { Button } from '@repo/ui/button'
import { MaintenanceSettingEditSheet } from '@/components/maintenance-setting/MaintenanceSettingEditSheet'
import { MaintenanceSettingList } from '@/components/maintenance-setting/MaintenanceSettingList'
import { buildRowForecast } from '@/components/maintenance-setting/maintenanceSettingForecast'
import { formatReminderTiming } from '@/components/notification-setting/reminderTiming'
import { withAuth } from '@/lib/hoc/withAuth'
import { useCanEditMaintenanceSetting } from '@/lib/hooks/useCanEditMaintenanceSetting'
import { useMaintenanceForecastSource } from '@/lib/hooks/useMaintenanceForecastSource'
import { useMaintenanceItems } from '@/lib/hooks/useMaintenanceItems'
import { useNotificationSetting } from '@/lib/hooks/useNotificationSetting'
import styles from './page.module.css'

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
  const { data: notificationSetting } = useNotificationSetting(canEdit)
  const [editingType, setEditingType] = useState<
    MaintenanceItem['type'] | null
  >(null)
  const { scheduleLogs, currentMileage } = useMaintenanceForecastSource(bikeId)
  const [now] = useState(() => new Date())

  const forecasts = useMemo(() => {
    if (!data || !scheduleLogs || currentMileage === null) return null
    return new Map(
      data.maintenanceItems.map((item) => [
        item.type,
        buildRowForecast(item, scheduleLogs, currentMileage, now),
      ])
    )
  }, [data, scheduleLogs, currentMileage, now])
  const hasItemWithoutRecord = forecasts
    ? [...forecasts.values()].some((forecast) => forecast.kind === 'noRecord')
    : false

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
        <MaintenanceSettingEditSheet
          key={editingItem.type}
          bikeId={bikeId}
          item={editingItem}
          scheduleLogs={scheduleLogs}
          currentMileage={currentMileage}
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
      {(canEdit || currentMileage !== null) && (
        <p className={styles.description}>
          {currentMileage !== null &&
            `いま ${currentMileage.toLocaleString('ja-JP')}km。`}
          {canEdit &&
            '項目をタップすると、このバイクの点検間隔と通知を変更できます。'}
        </p>
      )}
      {canEdit && (
        <p className={styles.description}>
          {notificationSetting
            ? formatReminderTiming(notificationSetting.maintenanceReminder)
            : 'いつ知らせるかは'}
          <Link href="/app/profile/notifications" className={styles.link}>
            通知設定
          </Link>
          で変えられます。
        </p>
      )}
      {hasItemWithoutRecord && (
        <p className={styles.description}>
          整備を記録した項目には、次の点検までの進み具合が出ます。
        </p>
      )}

      <MaintenanceSettingList
        items={data.maintenanceItems}
        forecasts={forecasts}
        canEdit={canEdit}
        onSelect={(item) => setEditingType(item.type)}
      />
    </div>
  )
}

export default withAuth(MaintenanceSettingsPage)
