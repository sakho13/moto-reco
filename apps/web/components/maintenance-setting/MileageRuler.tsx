'use client'

import {
  buildMileageRulerScale,
  formatRemainingMileage,
  type MileageDraftForecast,
} from './maintenanceSettingForecast'
import styles from './MileageRuler.module.css'

type MileageRulerProps = {
  draft: MileageDraftForecast
  defaultMileageInterval: number | null
}

/** 旗の札を、この位置より右では旗竿の左側に出す */
const FLAG_FLIP_RATIO = 0.72

/** 「いま」がこの位置より左にあるときは「前回」の札を出さない（重なるため） */
const LAST_LABEL_MIN_RATIO = 0.14

const formatKm = (value: number): string => value.toLocaleString('ja-JP')

const toPercent = (ratio: number): string => `${ratio * 100}%`

/**
 * 走行距離の間隔を表すものさし
 *
 * @remarks
 * 左端が前回の整備、塗りが「いま」までに走った距離、旗が次の点検の位置。
 * 図は読み上げから外し、同じ内容を下の2行の文で伝える。
 */
export function MileageRuler({
  draft,
  defaultMileageInterval,
}: MileageRulerProps) {
  const scale = buildMileageRulerScale(draft, defaultMileageInterval)
  const minorSize = toPercent(scale.minorUnit / scale.span)
  const majorSize = toPercent(scale.majorUnit / scale.span)

  return (
    <div className={styles.wrap}>
      <div className={styles.ruler} aria-hidden="true">
        <div
          className={styles.track}
          style={{ backgroundSize: `${minorSize} 6px, ${majorSize} 12px` }}
        />
        <div
          className={styles.done}
          style={{ width: toPercent(scale.nowRatio) }}
        />
        {scale.nowRatio >= LAST_LABEL_MIN_RATIO && (
          <span className={styles.lastLabel}>前回</span>
        )}
        <span
          className={styles.now}
          style={{ left: toPercent(scale.nowRatio) }}
        >
          いま
        </span>
        <span
          className={styles.flag}
          data-side={scale.dueRatio > FLAG_FLIP_RATIO ? 'left' : 'right'}
          style={{ left: toPercent(scale.dueRatio) }}
        >
          <span className={styles.flagLabel}>
            次 {formatKm(draft.dueMileage)}
          </span>
        </span>
      </div>
      <p className={styles.caption}>
        前回 {formatKm(draft.lastMileage)}km、いま{' '}
        {formatKm(draft.currentMileage)}km（1目盛り {formatKm(scale.minorUnit)}
        km）
      </p>
      <p className={styles.result} aria-live="polite">
        次は{' '}
        <b className={styles.resultValue}>{formatKm(draft.dueMileage)}km</b>、
        <span
          className={draft.remainingMileage < 0 ? styles.overdue : undefined}
        >
          {formatRemainingMileage(draft.remainingMileage)}
        </span>
      </p>
    </div>
  )
}
