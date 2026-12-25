import type { ParkingReservation } from '@repo/shared-types'
import styles from './ParkingReservationBadge.module.css'
import { RESERVATION_NOTICES } from './parkingLabels'

/**
 * 予約が必要な場所の注意
 *
 * @remarks
 * 予約が不要、または情報がない場所では何も表示しない。
 *
 * @param isDetailed 注意の内容まで書いた大きい表示にするか
 */
export function ParkingReservationBadge({
  reservation,
  isDetailed = false,
}: {
  reservation: ParkingReservation | null
  isDetailed?: boolean
}) {
  if (reservation === null || reservation === 'NOT_REQUIRED') return null
  const { label, description } = RESERVATION_NOTICES[reservation]

  if (!isDetailed) return <span className={styles.badge}>{label}</span>
  return (
    <div className={styles.notice} data-testid="parking-reservation">
      <p className={styles.title}>{label}</p>
      <p className={styles.description}>{description}</p>
    </div>
  )
}
