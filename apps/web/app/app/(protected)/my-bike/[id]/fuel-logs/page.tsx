'use client'

import Link from 'next/link'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { ApiV1Error } from '@repo/shared-domain'
import {
  getMonthIndex,
  summarizeMonthlyFuelEfficiency,
} from '@repo/shared-domain/monthlyFuelEfficiency'
import { getCurrentDate } from '@repo/shared-utils'
import { Button } from '@repo/ui/button'
import { FuelLedgerSection } from '@/components/bike/FuelLedgerSection'
import { InfoBox } from '@/components/bike/InfoBox'
import { FuelLogEditModal } from '@/components/fuel-log/FuelLogEditModal'
import { FuelLogRegisterModal } from '@/components/fuel-log/FuelLogRegisterModal'
import { FuelMonthPager } from '@/components/fuel-log/FuelMonthPager'
import { FuelMonthView } from '@/components/fuel-log/FuelMonthView'
import { withAuth } from '@/lib/hoc/withAuth'
import { useActiveBike } from '@/lib/hooks/useActiveBike'
import { useAllFuelLogs } from '@/lib/hooks/useAllFuelLogs'
import { useAuth } from '@/lib/hooks/useAuth'
import { GUEST_ACCOUNT_LIMITS } from '@/lib/statics'
import styles from './page.module.css'

function FuelLogsPage() {
  const params = useParams()
  const router = useRouter()
  const searchParams = useSearchParams()
  const { isGuest } = useAuth()
  const { setActiveBikeId } = useActiveBike()
  const bikeId = params.id as string
  const isAllView = searchParams.get('view') === 'all'
  const monthHref = `/app/my-bike/${bikeId}/fuel-logs`

  // 月を選ぶまでは null とし、最後に給油した月を表示する
  const [selectedMonthIndex, setSelectedMonthIndex] = useState<number | null>(
    null
  )
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false)
  const [editingFuelLogId, setEditingFuelLogId] = useState<string | null>(null)

  const { data: fuelLogs, error } = useAllFuelLogs(bikeId)
  const summary = useMemo(
    () => summarizeMonthlyFuelEfficiency(fuelLogs ?? []),
    [fuelLogs]
  )

  // 下部ナビゲーションの「記録」はアクティブ車両に給油を記録するため、
  // 表示中のバイクと食い違わないように揃える
  useEffect(() => {
    if (fuelLogs) {
      setActiveBikeId(bikeId)
    }
  }, [fuelLogs, bikeId, setActiveBikeId])

  if (error) {
    return (
      <div className={styles.page}>
        <div className={styles.errorBox}>
          <h1 className={styles.errorTitle}>エラー</h1>
          <p className={styles.errorMessage}>
            {error instanceof ApiV1Error
              ? error.message
              : '給油履歴の取得に失敗しました'}
          </p>
          <Button onClick={() => router.push(`/app/my-bike/${bikeId}`)}>
            愛車に戻る
          </Button>
        </div>
      </div>
    )
  }

  if (!fuelLogs) {
    return (
      <div className={styles.page}>
        <p className={styles.loading}>読み込み中...</p>
      </div>
    )
  }

  const recordedMonthIndexes = [...summary.months.keys()]
  const firstMonthIndex = Math.min(...recordedMonthIndexes)
  const latestRecordedMonthIndex = Math.max(...recordedMonthIndexes)
  const lastMonthIndex = Math.max(
    latestRecordedMonthIndex,
    getMonthIndex(getCurrentDate())
  )
  const monthIndex = Math.min(
    Math.max(selectedMonthIndex ?? latestRecordedMonthIndex, firstMonthIndex),
    lastMonthIndex
  )

  const hasFuelLogs = fuelLogs.length > 0
  const isAtGuestFuelLimit =
    isGuest && fuelLogs.length >= GUEST_ACCOUNT_LIMITS.FUEL_LOG

  return (
    <div className={styles.page}>
      {isRegisterModalOpen && (
        <FuelLogRegisterModal
          bikeId={bikeId}
          onClose={() => setIsRegisterModalOpen(false)}
          onSuccess={() => setIsRegisterModalOpen(false)}
        />
      )}

      {editingFuelLogId && (
        <FuelLogEditModal
          bikeId={bikeId}
          fuelLogId={editingFuelLogId}
          onClose={() => setEditingFuelLogId(null)}
          onSuccess={() => setEditingFuelLogId(null)}
        />
      )}

      <div className={styles.topBar}>
        {isAllView ? (
          <Link href={monthHref} className={styles.backLink}>
            ← 月ごとに見る
          </Link>
        ) : (
          hasFuelLogs && (
            <FuelMonthPager
              monthIndex={monthIndex}
              firstMonthIndex={firstMonthIndex}
              lastMonthIndex={lastMonthIndex}
              onChange={setSelectedMonthIndex}
            />
          )
        )}
        {hasFuelLogs && (
          <Button
            onClick={() => setIsRegisterModalOpen(true)}
            variant="primary"
            disabled={isAtGuestFuelLimit}
            className={styles.registerButton}
          >
            給油を記録
          </Button>
        )}
      </div>

      {isGuest && (
        <InfoBox variant={isAtGuestFuelLimit ? 'warning' : 'info'}>
          ゲストアカウントは給油履歴を{GUEST_ACCOUNT_LIMITS.FUEL_LOG}
          件まで登録できます（
          {fuelLogs.length}/{GUEST_ACCOUNT_LIMITS.FUEL_LOG}件）
        </InfoBox>
      )}

      {!hasFuelLogs ? (
        <div className={styles.empty}>
          <p className={styles.emptyMessage}>給油履歴がまだありません</p>
          <Button
            onClick={() => setIsRegisterModalOpen(true)}
            variant="primary"
          >
            給油を記録
          </Button>
        </div>
      ) : isAllView ? (
        <FuelLedgerSection
          bikeId={bikeId}
          allFuelLogs={fuelLogs}
          overallAverage={summary.overallAverage}
          onEdit={setEditingFuelLogId}
        />
      ) : (
        <FuelMonthView
          fuelLogs={fuelLogs}
          summary={summary}
          monthIndex={monthIndex}
          firstMonthIndex={firstMonthIndex}
          lastMonthIndex={lastMonthIndex}
          onMonthChange={setSelectedMonthIndex}
          onEdit={setEditingFuelLogId}
          allHref={`${monthHref}?view=all`}
        />
      )}
    </div>
  )
}

export default withAuth(FuelLogsPage)
