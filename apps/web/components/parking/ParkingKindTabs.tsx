import { PARKING_PLACE_KINDS, type ParkingPlaceKind } from '@repo/shared-types'
import styles from './ParkingKindTabs.module.css'
import { KIND_LABELS } from './parkingLabels'

/**
 * 駐車場と宿泊施設の切り替え
 */
export function ParkingKindTabs({
  value,
  onChange,
}: {
  value: ParkingPlaceKind
  onChange: (kind: ParkingPlaceKind) => void
}) {
  return (
    <div className={styles.tabs} role="group" aria-label="場所の種類">
      {PARKING_PLACE_KINDS.map((kind) => (
        <button
          key={kind}
          type="button"
          className={styles.tab}
          aria-pressed={value === kind}
          onClick={() => onChange(kind)}
        >
          {KIND_LABELS[kind]}
        </button>
      ))}
    </div>
  )
}
