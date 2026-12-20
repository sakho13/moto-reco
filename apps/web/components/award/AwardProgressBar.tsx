import styles from './AwardProgressBar.module.css'

type Props = {
  /** 進み具合（0〜1） */
  rate: number
  /** 読み上げ用の名前（例: 次のバッジ「行きつけのスタンド」まで） */
  label: string
}

/**
 * 次のバッジまでの進み具合
 */
export function AwardProgressBar({ rate, label }: Props) {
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
      <div className={styles.fill} style={{ width: `${percent}%` }} />
    </div>
  )
}
