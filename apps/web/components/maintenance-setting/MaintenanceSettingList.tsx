'use client'

import {
  MAINTENANCE_CATEGORIES,
  type MaintenanceItem,
} from '@repo/shared-types'
import { formatMaintenanceInterval } from './formatMaintenanceInterval'
import styles from './MaintenanceSettingList.module.css'

type MaintenanceSettingListProps = {
  items: MaintenanceItem[]
  /** 編集できるか。false のとき行はタップできない */
  canEdit: boolean
  onSelect: (item: MaintenanceItem) => void
}

/**
 * メンテナンス項目をカテゴリごとに並べる一覧
 *
 * @remarks
 * 各行に項目名・現在の点検間隔・「通知オフ」「変更済み」の印を出す。
 * 編集できるときは行全体がボタンになり、タップで編集モーダルを開く。
 */
export function MaintenanceSettingList({
  items,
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
              const content = (
                <>
                  <span className={styles.itemMain}>
                    <span className={styles.itemName}>{item.typeName}</span>
                    {item.isCustomized && (
                      <span className={styles.customizedTag}>変更済み</span>
                    )}
                    {!item.isEnabled && (
                      <span className={styles.disabledTag}>通知オフ</span>
                    )}
                  </span>
                  <span className={styles.interval}>
                    {formatMaintenanceInterval(
                      item.recommendedMileageInterval,
                      item.recommendedPeriodMonths
                    )}
                  </span>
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
