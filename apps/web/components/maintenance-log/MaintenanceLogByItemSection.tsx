'use client'

import type { ApiResponseMaintenanceLogDetail } from '@repo/shared-types'
import {
  MAINTENANCE_CATEGORIES,
  MAINTENANCE_CATEGORY_NAMES,
  MAINTENANCE_ITEMS_MASTER,
} from '@repo/shared-types'
import { formatDate } from '@repo/shared-utils'
import { BaseCard } from '@repo/ui/baseCard'
import { Button } from '@repo/ui/button'
import { useMaintenanceItems } from '@/lib/hooks/useMaintenanceItems'
import styles from './MaintenanceLogByItemSection.module.css'
import { PeriodicInspectionKinds } from './PeriodicInspectionKinds'

type ItemHistory = {
  performedAt: string
  mileage: number
  maintenanceLogId: string
}

type MaintenanceLogByItemSectionProps = {
  bikeId: string
  logs: ApiResponseMaintenanceLogDetail[]
  currentMileage?: number
  onRegister: () => void
  /**
   * PC（1024px〜）の台帳（Issue #575「05 画面案 ─ PC」）から使う場合に
   * `true` を渡す。枠線・影付きのカードをやめ、罫線と余白だけの見開きに揃える。
   */
  noBorder?: boolean
}

const buildItemHistoryMap = (
  logs: ApiResponseMaintenanceLogDetail[]
): Map<string, ItemHistory[]> => {
  const map = new Map<string, ItemHistory[]>()
  const sorted = [...logs].sort(
    (a, b) =>
      new Date(b.performedAt).getTime() - new Date(a.performedAt).getTime()
  )
  for (const log of sorted) {
    for (const item of log.items) {
      const list = map.get(item.maintenanceType) ?? []
      list.push({
        performedAt: log.performedAt,
        mileage: log.mileage,
        maintenanceLogId: log.maintenanceLogId,
      })
      map.set(item.maintenanceType, list)
    }
  }
  return map
}

const getRemainingMileage = (
  lastMileage: number,
  interval: number,
  currentMileage: number
): number => lastMileage + interval - currentMileage

const formatRecommendedInterval = (
  mileageInterval: number | null,
  periodMonths: number | null
): string | null => {
  const parts: string[] = []
  if (mileageInterval !== null)
    parts.push(`${mileageInterval.toLocaleString()}km毎`)
  if (periodMonths !== null) parts.push(`${periodMonths}ヶ月毎`)
  return parts.length > 0 ? parts.join(' / ') : null
}

/**
 * 項目別メンテナンス状況
 *
 * @remarks
 * 推奨間隔・超過判定・「あと○km」は、マイバイクの設定を反映した値
 * （`useMaintenanceItems`）で行う。設定の取得が終わるまで（取得失敗時も）は
 * 推奨間隔・超過・残りを出さず、最終実施日だけを表示する。
 * 通知オフの項目には超過の警告と残りを出さない。
 */
export const MaintenanceLogByItemSection = ({
  bikeId,
  logs,
  currentMileage,
  onRegister,
  noBorder,
}: MaintenanceLogByItemSectionProps) => {
  const historyMap = buildItemHistoryMap(logs)
  const { data: itemsData } = useMaintenanceItems(bikeId)
  const resolvedItems = new Map(
    (itemsData?.maintenanceItems ?? []).map((item) => [item.type, item])
  )

  const categories = MAINTENANCE_CATEGORIES.map((cat) => ({
    category: cat,
    label: MAINTENANCE_CATEGORY_NAMES[cat],
    items: MAINTENANCE_ITEMS_MASTER.filter((item) => item.category === cat),
  }))

  return (
    <BaseCard title="項目別メンテナンス状況" noBorder={noBorder}>
      {logs.length === 0 ? (
        <div className={styles.emptyState}>
          <p>メンテナンス履歴がまだありません</p>
          <Button onClick={onRegister} variant="primary">
            最初のメンテナンスを登録
          </Button>
        </div>
      ) : (
        <div className={styles.categoryList}>
          {categories.map(({ category, label, items }) => (
            <div key={category} className={styles.categorySection}>
              <p className={styles.categoryLabel}>{label}</p>
              <div className={styles.itemList}>
                {items.map((masterItem) => {
                  const history = historyMap.get(masterItem.type)
                  const latest = history?.[0]

                  const resolved = resolvedItems.get(masterItem.type)
                  const mileageInterval =
                    resolved?.recommendedMileageInterval ?? null
                  const isEnabled = resolved?.isEnabled ?? true

                  const overMileage =
                    isEnabled &&
                    currentMileage !== undefined &&
                    latest &&
                    mileageInterval !== null
                      ? currentMileage - latest.mileage > mileageInterval
                      : false

                  const recommendedInterval = resolved
                    ? formatRecommendedInterval(
                        mileageInterval,
                        resolved.recommendedPeriodMonths
                      )
                    : null

                  const remainingKm =
                    isEnabled &&
                    currentMileage !== undefined &&
                    latest &&
                    mileageInterval !== null
                      ? getRemainingMileage(
                          latest.mileage,
                          mileageInterval,
                          currentMileage
                        )
                      : null

                  return (
                    <div
                      key={masterItem.type}
                      className={`${styles.itemRow} ${overMileage ? styles.overdue : ''}`}
                    >
                      <div className={styles.itemName}>
                        {masterItem.typeName}
                        {overMileage && (
                          <span className={styles.overdueTag}>要確認</span>
                        )}
                        {masterItem.type === 'PERIODIC_INSPECTION' && (
                          <PeriodicInspectionKinds
                            className={styles.itemKinds}
                          />
                        )}
                      </div>
                      <div className={styles.itemDetail}>
                        {latest ? (
                          <>
                            <span className={styles.lastDate}>
                              最終: {formatDate(latest.performedAt)}
                              <span className={styles.lastMileage}>
                                ({latest.mileage.toLocaleString()}km)
                              </span>
                            </span>
                            {remainingKm !== null && remainingKm > 0 && (
                              <span className={styles.remainingMileage}>
                                あと {remainingKm.toLocaleString()} km
                              </span>
                            )}
                            {recommendedInterval !== null && (
                              <span className={styles.recommendedInterval}>
                                推奨: {recommendedInterval}
                              </span>
                            )}
                          </>
                        ) : (
                          <>
                            <span className={styles.noRecord}>記録なし</span>
                            {recommendedInterval !== null && (
                              <span className={styles.recommendedInterval}>
                                推奨: {recommendedInterval}
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </BaseCard>
  )
}
