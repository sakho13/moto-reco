import type { ParkingFit } from '@repo/shared-types'
import styles from './ParkingFitBadge.module.css'
import { FIT_ICON_PATHS } from './parkingFitIcon'
import { FIT_LABELS } from './parkingLabels'

const FIT_CLASS: Record<ParkingFit, string> = {
  PARKED: styles.parked!,
  LIKELY: styles.likely!,
  NOT_FIT: styles.notFit!,
  UNKNOWN: styles.unknown!,
}

/**
 * 愛車を置けるかどうかの判定の表示
 *
 * @param description 判定の理由。渡すと大きい表示になる
 */
export function ParkingFitBadge({
  fit,
  description,
}: {
  fit: ParkingFit
  description?: string
}) {
  return (
    <span
      className={`${styles.badge} ${FIT_CLASS[fit]} ${description ? styles.large : ''}`}
    >
      <svg viewBox="4 3 26 26" className={styles.icon} aria-hidden="true">
        <path d={FIT_ICON_PATHS[fit]} />
      </svg>
      <span>
        <span className={styles.label}>{FIT_LABELS[fit]}</span>
        {description && (
          <span className={styles.description}>{description}</span>
        )}
      </span>
    </span>
  )
}
