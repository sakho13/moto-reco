import type { ApiResponseParkingReportItem } from '@repo/shared-types'
import { Button } from '@repo/ui/button'
import styles from './ParkingReportList.module.css'
import {
  FAIL_REASON_LABELS,
  formatDisplacementClass,
  formatYearMonth,
} from './parkingLabels'

/**
 * 最近の報告の一覧。自分の報告には日付と削除ボタンを出す
 */
export function ParkingReportList({
  reports,
  deletingReportId,
  onDelete,
}: {
  reports: ApiResponseParkingReportItem[]
  deletingReportId: string | null
  onDelete: (reportId: string) => void
}) {
  if (reports.length === 0) {
    return (
      <p className={styles.empty}>
        まだ報告がありません。最初の報告をお待ちしています。
      </p>
    )
  }

  return (
    <ul className={styles.list}>
      {reports.map((report) => (
        <li key={report.reportId} className={styles.item}>
          <p className={styles.head}>
            <span className={report.couldPark ? styles.ok : styles.ng}>
              {report.couldPark ? '置けた' : '置けなかった'}
            </span>
            {report.displacementClass && (
              <span>{formatDisplacementClass(report.displacementClass)}</span>
            )}
            {report.isMine && <span className={styles.mine}>自分</span>}
            <span className={styles.date}>
              {report.visitedOn
                ? report.visitedOn.replaceAll('-', '/')
                : formatYearMonth(report.visitedMonth)}
            </span>
          </p>
          {report.failReasons.length > 0 && (
            <p className={styles.body}>
              {report.failReasons
                .map((reason) => FAIL_REASON_LABELS[reason])
                .join('、')}
            </p>
          )}
          {report.comment && <p className={styles.body}>{report.comment}</p>}
          {report.isMine && (
            <Button
              type="button"
              variant="quiet"
              size="sm"
              onClick={() => onDelete(report.reportId)}
              loading={deletingReportId === report.reportId}
            >
              この報告を削除
            </Button>
          )}
        </li>
      ))}
    </ul>
  )
}
