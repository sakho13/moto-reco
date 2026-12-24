import type { ApiResponseParkingReportSummary } from '@repo/shared-types'
import styles from './ParkingReportSummary.module.css'
import { formatYearMonth } from './parkingLabels'

/**
 * 最後に確認された年月と報告の人数。1年以上前なら「要確認」を付ける
 */
export function ParkingReportSummary({
  summary,
}: {
  summary: ApiResponseParkingReportSummary
}) {
  return (
    <span className={styles.summary}>
      {summary.lastReportedMonth
        ? `最終確認 ${formatYearMonth(summary.lastReportedMonth)}・${summary.reporterCount}人`
        : '報告なし'}
      {summary.isStale && <span className={styles.stale}>要確認</span>}
    </span>
  )
}
