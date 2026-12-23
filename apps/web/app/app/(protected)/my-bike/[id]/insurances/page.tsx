'use client'

import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useState } from 'react'
import { INSURANCE_TYPES } from '@repo/shared-types'
import { Button } from '@repo/ui/button'
import {
  InsuranceFormModal,
  type InsuranceFormMode,
} from '@/components/insurance/InsuranceFormModal'
import { InsuranceTypeSection } from '@/components/insurance/InsuranceTypeSection'
import { withAuth } from '@/lib/hoc/withAuth'
import { useCanUseMaintenanceReminder } from '@/lib/hooks/useCanUseMaintenanceReminder'
import { useInsurances } from '@/lib/hooks/useInsurances'
import styles from './page.module.css'

/**
 * マイバイクの保険（自賠責・任意保険）
 *
 * @remarks
 * 種別ごとに契約を満了日の新しい順で並べる。契約の更新は上書きせず、
 * 「更新を登録」から新しい契約として登録する。
 */
function InsurancesPage() {
  const params = useParams()
  const router = useRouter()
  const bikeId = params.id as string
  const { data, error, isLoading } = useInsurances(bikeId)
  const { canUse: canUseReminder } = useCanUseMaintenanceReminder()
  const [formMode, setFormMode] = useState<InsuranceFormMode | null>(null)

  const backButton = (
    <Button
      onClick={() => router.push(`/app/my-bike/${bikeId}`)}
      variant="cloud"
    >
      ← 戻る
    </Button>
  )

  return (
    <div className={styles.page}>
      {formMode && (
        <InsuranceFormModal
          bikeId={bikeId}
          mode={formMode}
          onClose={() => setFormMode(null)}
        />
      )}

      <div className={styles.topBar}>{backButton}</div>

      <h1 className={styles.title}>保険</h1>
      <p className={styles.description}>
        自賠責保険と任意保険の期間を記録します。更新したときは、前の契約を書き換えずに新しい契約として登録してください。
      </p>
      {canUseReminder && (
        <p className={styles.description}>
          満了が近づくとお知らせします。いつ知らせるかは
          <Link href="/app/profile/notifications" className={styles.link}>
            通知設定
          </Link>
          で変えられます。
        </p>
      )}

      {isLoading && !data ? (
        <p className={styles.description}>読み込み中...</p>
      ) : error || !data ? (
        <p className={styles.error} role="alert">
          {error?.message ?? '保険の取得に失敗しました'}
        </p>
      ) : (
        INSURANCE_TYPES.map((type) => (
          <InsuranceTypeSection
            key={type}
            type={type}
            items={data.insurances.filter((item) => item.type === type)}
            onCreate={() => setFormMode({ kind: 'create', type })}
            onEdit={(item) => setFormMode({ kind: 'edit', item })}
            onRenew={(item) => setFormMode({ kind: 'renew', item })}
          />
        ))
      )}
    </div>
  )
}

export default withAuth(InsurancesPage)
