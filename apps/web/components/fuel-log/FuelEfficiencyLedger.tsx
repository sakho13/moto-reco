'use client'

import { Map as MapIcon, Pencil } from 'lucide-react'
import {
  estimateInitialFuelEfficiency,
  resolveSavedFuelLogEfficiencyReason,
  SAVED_FUEL_LOG_EFFICIENCY_REASON_LABELS,
} from '@repo/shared-domain/fuelLogSheet'
import type { ApiResponseFuelLogDetail } from '@repo/shared-types'
import { Button } from '@repo/ui/button'
import styles from './FuelEfficiencyLedger.module.css'

/** 最も長い棒の右に、全体平均の線の文字が収まる余白を残すための倍率 */
const BAR_SCALE_MARGIN = 1.08

type Props = {
  /** 表示する給油履歴。上から並べる順に渡す */
  fuelLogs: readonly ApiResponseFuelLogDetail[]
  /** 同じバイクの給油履歴の全件（順不同で可）。棒の縮尺と、燃費が出ない理由の判定に使う */
  allFuelLogs: readonly ApiResponseFuelLogDetail[]
  overallAverage: number | null
  /** 「最高」の印を付ける給油 */
  bestFuelLogId?: string | null
  /** 「最低」の印を付ける給油 */
  worstFuelLogId?: string | null
  /** 給油した年と総走行距離（ODO）も表示するか */
  showYearAndOdometer?: boolean
  onEdit: (fuelLogId: string) => void
}

function formatDay(refueledAt: string): string {
  const date = new Date(refueledAt)
  return `${date.getMonth() + 1}/${date.getDate()}`
}

/**
 * 燃費を棒で比べられる給油の台帳
 *
 * @remarks
 * 棒の長さは0 km/Lを起点とし、全体平均の破線が全行を貫く。
 * 棒の縮尺は全件の最高値で決めるため、表示する月や絞り込みを変えても変わらない。
 * 初回給油の燃費は参考値のため、縮尺には使わず、枠線だけの棒で区別する。
 */
export function FuelEfficiencyLedger({
  fuelLogs,
  allFuelLogs,
  overallAverage,
  bestFuelLogId = null,
  worstFuelLogId = null,
  showYearAndOdometer = false,
  onEdit,
}: Props) {
  const allByMileageAsc = [...allFuelLogs].sort((a, b) => a.mileage - b.mileage)
  const initial = estimateInitialFuelEfficiency(allFuelLogs)
  const highestEfficiency = Math.max(
    0,
    ...allFuelLogs.map((log) => log.fuelEfficiency ?? 0),
    ...fuelLogs.map((log) => log.fuelEfficiency ?? 0)
  )
  const barScale =
    (highestEfficiency || (initial?.fuelEfficiency ?? 0)) * BAR_SCALE_MARGIN
  const toPercent = (value: number) =>
    barScale > 0 ? Math.min((value / barScale) * 100, 100) : 0
  const averageLeft =
    overallAverage !== null ? `${toPercent(overallAverage)}%` : null

  const resolveMark = (fuelLogId: string) => {
    if (fuelLogId === bestFuelLogId) return '最高'
    if (fuelLogId === worstFuelLogId) return '最低'
    return null
  }

  const resolveUnmeasuredText = (log: ApiResponseFuelLogDetail) =>
    log.isFullTank
      ? SAVED_FUEL_LOG_EFFICIENCY_REASON_LABELS[
          resolveSavedFuelLogEfficiencyReason(allByMileageAsc, log.fuelLogId)
        ]
      : '継ぎ足し（次回に繰越）'

  return (
    <div className={styles.ledger}>
      <div className={styles.header} aria-hidden="true">
        <span className={styles.headDate}>給油日</span>
        <span className={styles.headTrack}>
          {averageLeft !== null && (
            <span className={styles.averageLabel} style={{ left: averageLeft }}>
              全体平均 {overallAverage?.toFixed(1)}
            </span>
          )}
        </span>
        <span className={styles.headNumber}>km/L</span>
        <span className={styles.headDetail}>走った距離</span>
        <span className={styles.headDetail}>給油量</span>
        <span className={styles.headDetail}>金額</span>
        <span className={styles.headDetail}>単価</span>
      </div>

      <ul className={styles.list}>
        {fuelLogs.map((log) => {
          const day = formatDay(log.refueledAt)
          const distance = Math.max(log.mileage - log.previousMileage, 0)
          const isInitialEstimate =
            log.fuelEfficiency === null && log.fuelLogId === initial?.fuelLogId
          const fuelEfficiency = isInitialEstimate
            ? initial.fuelEfficiency
            : log.fuelEfficiency
          const mark = isInitialEstimate
            ? '初回給油'
            : resolveMark(log.fuelLogId)
          const hasNote =
            isInitialEstimate ||
            showYearAndOdometer ||
            log.memo !== null ||
            log.touringTitle !== null

          return (
            <li key={log.fuelLogId} className={styles.row}>
              <time className={styles.date} dateTime={log.refueledAt}>
                {showYearAndOdometer && (
                  <span className={styles.year}>
                    {new Date(log.refueledAt).getFullYear()}年
                  </span>
                )}
                {day}
              </time>

              <span className={styles.track}>
                {fuelEfficiency !== null ? (
                  <span
                    className={
                      isInitialEstimate
                        ? `${styles.bar} ${styles.estimateBar}`
                        : styles.bar
                    }
                    style={{ width: `${toPercent(fuelEfficiency)}%` }}
                  >
                    {mark}
                  </span>
                ) : (
                  <span className={styles.unmeasured}>
                    {resolveUnmeasuredText(log)}
                  </span>
                )}
                {averageLeft !== null && fuelEfficiency !== null && (
                  <span
                    className={styles.averageLine}
                    style={{ left: averageLeft }}
                  />
                )}
              </span>

              <span className={styles.efficiency}>
                {fuelEfficiency?.toFixed(1) ?? '—'}
              </span>

              <span className={styles.details}>
                <span className={styles.detail}>
                  {distance.toLocaleString()}km
                </span>
                <span className={styles.detail}>{log.amount.toFixed(1)}L</span>
                <span className={styles.detail}>
                  ¥{log.totalPrice.toLocaleString()}
                </span>
                <span className={`${styles.detail} ${styles.pricePerLiter}`}>
                  {log.pricePerLiter !== null
                    ? `${Math.round(log.pricePerLiter)}円/L`
                    : '—'}
                </span>
              </span>

              <Button
                type="button"
                variant="quiet"
                size="iconSm"
                className={styles.edit}
                aria-label={`${day}の給油を編集`}
                onClick={() => onEdit(log.fuelLogId)}
              >
                <Pencil size={18} strokeWidth={2} aria-hidden="true" />
              </Button>

              {hasNote && (
                <span className={styles.note}>
                  {isInitialEstimate && <span>参考値（平均には含めない）</span>}
                  {showYearAndOdometer && (
                    <span>ODO {log.mileage.toLocaleString()}km</span>
                  )}
                  {log.memo && <span>{log.memo}</span>}
                  {log.touringTitle && (
                    <span className={styles.touring}>
                      <MapIcon size={12} strokeWidth={2} aria-hidden="true" />
                      {log.touringTitle}
                    </span>
                  )}
                </span>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
