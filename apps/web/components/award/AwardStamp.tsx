import styles from './AwardStamp.module.css'
import { formatAwardTier, getAwardGrade } from './awardGrade'

type Props = {
  title: string
  tier: number
  /** 獲得済みか。未獲得は薄い輪郭で出す */
  achieved: boolean
  size?: 'sm' | 'md' | 'lg'
  /** 押印の動きをつけるか（獲得演出用） */
  animate?: boolean
}

/** 印面に判子の名前まで彫るか。小さい判子は段だけを大きく彫り、名前は判子の下に添える */
const SHOWS_TITLE_INSIDE: Record<NonNullable<Props['size']>, boolean> = {
  sm: false,
  md: true,
  lg: true,
}

/**
 * 判子（アワード1段階分）
 *
 * @remarks
 * 「完走」スタンプ（`TouringStatusMark`）と同じ押印の意匠。
 * 段階が上がるほど朱 → 藍 → 金と格上の色になる。
 */
export function AwardStamp({
  title,
  tier,
  achieved,
  size = 'md',
  animate = false,
}: Props) {
  const grade = getAwardGrade(tier)
  const className = [
    styles.stamp,
    styles[size],
    achieved ? styles[grade] : styles.locked,
    animate && achieved ? styles.press : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <span
      className={className}
      role="img"
      aria-label={`${title}（${formatAwardTier(tier)}・${achieved ? '獲得済み' : '未獲得'}）`}
    >
      {SHOWS_TITLE_INSIDE[size] ? (
        <>
          <span className={styles.tier} aria-hidden="true">
            {formatAwardTier(tier)}
          </span>
          <span className={styles.title} aria-hidden="true">
            {title}
          </span>
        </>
      ) : (
        <span className={styles.tierOnly} aria-hidden="true">
          {formatAwardTier(tier)}
        </span>
      )}
    </span>
  )
}
