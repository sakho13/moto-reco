'use client'

import {
  MAINTENANCE_CATEGORIES,
  type MaintenanceItem,
  type MaintenanceType,
} from '@repo/shared-types'
import { formatMaintenanceInterval } from './formatMaintenanceInterval'
import {
  formatDueMonth,
  formatRemainingDays,
  formatRemainingMileage,
  type MaintenanceSettingRowForecast,
} from './maintenanceSettingForecast'
import styles from './MaintenanceSettingList.module.css'

type MaintenanceSettingListProps = {
  items: MaintenanceItem[]
  /** 項目ごとの次の点検。整備記録・総走行距離の取得前は null */
  forecasts: ReadonlyMap<MaintenanceType, MaintenanceSettingRowForecast> | null
  /** 編集できるか。false のとき行はタップできない */
  canEdit: boolean
  onSelect: (item: MaintenanceItem) => void
}

type RowRailProps = {
  forecast: MaintenanceSettingRowForecast
  isEnabled: boolean
}

/** 前回から次の点検までの進み具合と、次の点検の距離・時期 */
function RowRail({ forecast, isEnabled }: RowRailProps) {
  if (forecast.kind !== 'mileage' && forecast.kind !== 'period') {
    return null
  }

  const next =
    forecast.kind === 'mileage'
      ? `次は ${forecast.dueMileage.toLocaleString('ja-JP')}km`
      : `次は ${formatDueMonth(forecast.dueDate)}`
  const remaining =
    forecast.kind === 'mileage'
      ? formatRemainingMileage(forecast.remainingMileage)
      : formatRemainingDays(forecast.remainingDays)
  const isOverdue =
    forecast.kind === 'mileage'
      ? forecast.remainingMileage < 0
      : forecast.remainingDays < 0

  const railClass = !isEnabled
    ? styles.railOff
    : isOverdue
      ? styles.railOverdue
      : ''

  return (
    <>
      <span className={`${styles.rail} ${railClass}`} aria-hidden="true">
        <span
          className={styles.railFill}
          style={{ width: `${forecast.progress * 100}%` }}
        />
      </span>
      <span className={styles.meta}>
        <span>{next}</span>
        {isEnabled ? (
          <span
            className={`${styles.remaining} ${isOverdue ? styles.remainingOverdue : ''}`}
          >
            {remaining}
          </span>
        ) : (
          <span>点検予定に出さない</span>
        )}
      </span>
    </>
  )
}

/**
 * メンテナンス項目をカテゴリごとに並べる一覧
 *
 * @remarks
 * 各行に項目名・現在の点検間隔・「通知オフ」「変更済み」の印を出す。
 * 前回の整備記録がある項目には、次の点検までの進み具合を細いレールで出す。
 * 編集できるときは行全体がボタンになり、タップで編集シートを開く。
 */
export function MaintenanceSettingList({
  items,
  forecasts,
  canEdit,
  onSelect,
}: MaintenanceSettingListProps) {
  const categories = MAINTENANCE_CATEGORIES.map((category) => {
    const categoryItems = items.filter((item) => item.category === category)
    return {
      category,
      label: categoryItems[0]?.categoryName ?? category,
      items: categoryItems,
    }
  }).filter(({ items: categoryItems }) => categoryItems.length > 0)

  return (
    <div className={styles.categoryList} data-testid="maintenance-setting-list">
      {categories.map(({ category, label, items: categoryItems }) => (
        <section key={category} className={styles.categorySection}>
          <h2 className={styles.categoryLabel}>{label}</h2>
          <ul className={styles.itemList}>
            {categoryItems.map((item) => {
              const forecast = forecasts?.get(item.type)
              const content = (
                <>
                  <span className={styles.itemHead}>
                    <span className={styles.itemMain}>
                      <span className={styles.itemName}>{item.typeName}</span>
                      {item.isCustomized && (
                        <span
                          className={`${styles.stamp} ${styles.stampCustomized}`}
                        >
                          変更済み
                        </span>
                      )}
                      {!item.isEnabled && (
                        <span className={`${styles.stamp} ${styles.stampOff}`}>
                          通知オフ
                        </span>
                      )}
                    </span>
                    <span className={styles.interval}>
                      {formatMaintenanceInterval(
                        item.recommendedMileageInterval,
                        item.recommendedPeriodMonths
                      )}
                    </span>
                  </span>
                  {forecast && (
                    <RowRail forecast={forecast} isEnabled={item.isEnabled} />
                  )}
                </>
              )

              return (
                <li key={item.type} className={styles.itemRow}>
                  {canEdit ? (
                    <button
                      type="button"
                      className={styles.itemButton}
                      onClick={() => onSelect(item)}
                    >
                      {content}
                    </button>
                  ) : (
                    <div className={styles.itemStatic}>{content}</div>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
