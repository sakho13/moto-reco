'use client'

import { Map as MapIcon } from 'lucide-react'
import {
  SAVED_FUEL_LOG_EFFICIENCY_REASON_LABELS,
  type SavedFuelLogEfficiencyReason,
} from '@repo/shared-domain/fuelLogSheet'
import type { ApiResponseFuelLogDetail } from '@repo/shared-types'
import { formatDate } from '@repo/shared-utils'
import { ClickableListCard } from '@/components/ClickableListCard'
import styles from './FuelLogItem.module.css'

export interface FuelLogItemProps {
  fuelLog: ApiResponseFuelLogDetail
  /**
   * 燃費が算出できない満タン給油（`isFullTank: true` かつ `fuelEfficiency: null`）
   * について、「初回給油」／「前回が継ぎ足し」のどちらの表示にするかの判定結果。
   */
  efficiencyUnavailableReason?: SavedFuelLogEfficiencyReason
  onEdit: (fuelLogId: string) => void
}

export const FuelLogItem = ({
  fuelLog,
  efficiencyUnavailableReason = 'no-previous-log',
  onEdit,
}: FuelLogItemProps) => {
  return (
    <ClickableListCard onClick={() => onEdit(fuelLog.fuelLogId)}>
      {/* 行1: メイン情報（燃費・総走行距離・日付） */}
      <div className={styles.mainRow}>
        <div className={styles.fuelEfficiency}>
          {fuelLog.fuelEfficiency !== null ? (
            <>
              {fuelLog.fuelEfficiency.toFixed(1)}{' '}
              <span className={styles.unit}>km/L</span>
            </>
          ) : !fuelLog.isFullTank ? (
            <span className={styles.continuationRefuel}>
              継ぎ足し
              <span className={styles.continuationRefuelNote}>次回に繰越</span>
            </span>
          ) : (
            <span className={styles.initialRefuel}>
              {
                SAVED_FUEL_LOG_EFFICIENCY_REASON_LABELS[
                  efficiencyUnavailableReason
                ]
              }
            </span>
          )}
        </div>

        <div className={styles.metaInfo}>
          <span className={styles.totalMileage}>
            {fuelLog.mileage.toLocaleString()}km
          </span>

          <span className={styles.date}>{formatDate(fuelLog.refueledAt)}</span>
        </div>
      </div>

      {/* 行2: 詳細情報（給油量・価格・単価） */}
      <div className={styles.detailsRow}>
        <span>{fuelLog.amount.toFixed(1)}L</span>
        <span className={styles.separator}>|</span>
        <span>¥{fuelLog.totalPrice.toLocaleString()}</span>
        {fuelLog.pricePerLiter !== null && (
          <>
            <span className={styles.separator}>|</span>
            <span>¥{Math.round(fuelLog.pricePerLiter)}/L</span>
          </>
        )}
      </div>

      {fuelLog.memo && (
        <div className={styles.memoRow}>
          <span className={styles.memoLabel}>メモ:</span>
          <span className={styles.memoText}>{fuelLog.memo}</span>
        </div>
      )}

      {fuelLog.touringTitle && (
        <div className={styles.touringRow}>
          <MapIcon size={14} strokeWidth={2} />
          <span className={styles.touringName}>{fuelLog.touringTitle}</span>
        </div>
      )}
    </ClickableListCard>
  )
}
