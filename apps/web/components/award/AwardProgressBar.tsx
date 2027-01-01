import styles from './AwardProgressBar.module.css'

type Props = {
  /** 進み具合（0〜1） */
  rate: number
  /** 読み上げ用の名前（例: 次のバッジ「給油の心得」まで） */
  label: string
  /**
   * 0 から伸ばして見せるときの開始の遅れ（例: 1.2s）
   *
   * @remarks
   * 獲得演出で、メダルと文字が出そろってから伸ばすために使う。省くと伸ばさない。
   */
  fillDelay?: string
}

/**
 * 次のバッジまでの進み具合
 */
export function AwardProgressBar({ rate, label, fillDelay }: Props) {
  const percent = Math.round(Math.min(1, Math.max(0, rate)) * 100)
  return (
    <div
      className={styles.track}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
    >
      <div
        className={
          fillDelay === undefined
            ? styles.fill
            : `${styles.fill} ${styles.fillGrow}`
        }
        style={{
          width: `${percent}%`,
          ...(fillDelay === undefined ? {} : { animationDelay: fillDelay }),
        }}
      />
    </div>
  )
}
