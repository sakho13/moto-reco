import type { ApiResponseParkingPlaceDetail } from '@repo/shared-types'
import styles from './ParkingConditionList.module.css'
import {
  CONDITION_DEFINITIONS,
  CONDITION_KEYS,
  getConditionValueLabel,
} from './parkingLabels'

type Row = { label: string; value: string | null; count?: string }

/**
 * 場所の条件の一覧。報告から決めた条件には「4人中3人」の内訳を添える
 */
export function ParkingConditionList({
  place,
}: {
  place: ApiResponseParkingPlaceDetail
}) {
  const rows: Row[] = [
    ...CONDITION_KEYS.map((key): Row => {
      const tally = place.conditions[key]
      // 予約は、報告がなくても登録時の値がある
      const value =
        key === 'reservation' ? place.reservation : (tally?.value ?? null)
      return {
        label: CONDITION_DEFINITIONS[key].label,
        value: value === null ? null : getConditionValueLabel(key, value),
        count: tally
          ? `${tally.answeredCount}人中${tally.agreedCount}人`
          : undefined,
      }
    }),
    {
      label: '24時間',
      value:
        place.isAllDay === null
          ? null
          : place.isAllDay
            ? '出し入れできる'
            : 'できない',
    },
    { label: '料金', value: place.feeNote },
    {
      label: '台数',
      value: place.capacity === null ? null : `${place.capacity}台`,
    },
  ]

  return (
    <dl className={styles.list}>
      {rows.map((row) => (
        <div key={row.label} className={styles.row}>
          <dt className={styles.label}>{row.label}</dt>
          <dd className={styles.value}>
            <span className={row.value ? styles.known : styles.unknown}>
              {row.value ?? '情報なし'}
            </span>
            {row.count && <span className={styles.count}>{row.count}</span>}
          </dd>
        </div>
      ))}
    </dl>
  )
}
