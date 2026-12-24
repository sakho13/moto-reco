import Link from 'next/link'
import type { ApiResponseParkingPlaceListItem } from '@repo/shared-types'
import { ParkingFitBadge } from './ParkingFitBadge'
import styles from './ParkingPlaceListItem.module.css'
import { ParkingReportSummary } from './ParkingReportSummary'
import { ParkingReservationBadge } from './ParkingReservationBadge'
import {
  formatDistance,
  getConditionValueLabel,
  LODGING_LOCATION_LABELS,
} from './parkingLabels'

/**
 * 検索結果の1件
 */
export function ParkingPlaceListItem({
  place,
}: {
  place: ApiResponseParkingPlaceListItem
}) {
  const tags = [
    place.isCovered !== null &&
      getConditionValueLabel('isCovered', place.isCovered),
    place.isAllDay && '24時間',
    place.lodgingParkingLocation &&
      LODGING_LOCATION_LABELS[place.lodgingParkingLocation],
  ].filter(Boolean)

  return (
    <Link href={`/app/parking/${place.placeId}`} className={styles.item}>
      <span className={styles.row}>
        <span className={styles.name}>{place.name}</span>
        <span className={styles.distance}>
          {formatDistance(place.distanceMeters)}
        </span>
      </span>
      <span className={styles.meta}>
        {place.fit && <ParkingFitBadge fit={place.fit} />}
        <ParkingReservationBadge reservation={place.reservation} />
        {tags.length > 0 && <span>{tags.join('・')}</span>}
      </span>
      <ParkingReportSummary summary={place.summary} />
    </Link>
  )
}
