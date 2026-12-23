import { PERIODIC_INSPECTION_KINDS } from '@repo/shared-types'
import styles from './PeriodicInspectionKinds.module.css'

type Props = {
  /** 置き場所ごとの余白などを足すためのクラス名 */
  className?: string
}

/**
 * 1年点検に12か月点検と24か月点検（車検の年）の両方が含まれることを示す小さなラベル群
 *
 * @remarks
 * 24か月点検は別の項目として持たず、1年点検の記録として扱う。
 * そのことを、1年点検の名前を出す場所（点検の予定・記録の案内・整備記録の項目選択・
 * 項目別の履歴）の近くに並べて見せる。
 */
export function PeriodicInspectionKinds({ className }: Props) {
  return (
    <ul
      className={className ? `${styles.list} ${className}` : styles.list}
      aria-label="1年点検に含む点検"
      data-testid="periodic-inspection-kinds"
    >
      {PERIODIC_INSPECTION_KINDS.map((kind) => (
        <li key={kind.label} className={styles.kind}>
          <span className={styles.label}>{kind.label}</span>
          <span className={styles.timing}>{kind.timing}</span>
        </li>
      ))}
    </ul>
  )
}
