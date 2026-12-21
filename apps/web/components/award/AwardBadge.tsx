import {
  Flag,
  Fuel,
  Gauge,
  type LucideIcon,
  MapPin,
  Motorbike,
  Route,
} from 'lucide-react'
import { type CSSProperties, useId } from 'react'
import {
  AWARD_GRADE_LABELS,
  getAwardDefinition,
  getAwardGrade,
} from '@repo/shared-domain'
import type { AwardCategory, AwardGrade } from '@repo/shared-types'
import styles from './AwardBadge.module.css'
import { formatAwardTier } from './awardGrade'

type Props = {
  category: AwardCategory
  title: string
  tier: number
  /** 獲得済みか。未獲得は色を抜いた影だけで出す */
  achieved: boolean
  size?: 'sm' | 'md' | 'lg'
  /** 獲得の演出をつけるか（獲得演出用） */
  animate?: boolean
}

/** 指標ごとのアイコン。バッジの中央に金属の色で入れる */
const CATEGORY_ICONS: Readonly<Record<AwardCategory, LucideIcon>> = {
  FUEL_COUNT: Fuel,
  TOURING_COUNT: Flag,
  TOURING_SPOT: MapPin,
  TOURING_DISTANCE: Route,
  BIKE_COUNT: Motorbike,
  BIKE_ODOMETER: Gauge,
}

const GRADE_CLASS_NAMES: Readonly<Record<AwardGrade, string>> = {
  BRONZE: 'bronze',
  SILVER: 'silver',
  GOLD: 'gold',
  PLATINUM: 'platinum',
}

/** 獲得の演出で、着地したメダルから飛ぶ火花の数（ゴールドはこの半分） */
const SPARK_COUNT = 16

/** スプロケットの歯の数 */
const SPROCKET_TEETH = 16
/** 歯先の半径 */
const SPROCKET_OUTER_RADIUS = 49
/** 歯元の半径 */
const SPROCKET_ROOT_RADIUS = 43

/**
 * バイクのスプロケット（歯車）の輪郭を作る
 *
 * @remarks
 * 1歯ぶんを「歯元 → 歯先の立ち上がり → 歯先 → 歯元へ下がる」の台形で刻み、
 * 中心 (50, 50) のまわりに並べる。
 */
function buildSprocketPath(): string {
  const pitch = (Math.PI * 2) / SPROCKET_TEETH
  const toPoint = (radius: number, angle: number) =>
    `${(50 + radius * Math.cos(angle)).toFixed(2)},${(50 + radius * Math.sin(angle)).toFixed(2)}`
  const points: string[] = []
  for (let i = 0; i < SPROCKET_TEETH; i++) {
    const start = i * pitch - Math.PI / 2
    points.push(toPoint(SPROCKET_ROOT_RADIUS, start))
    points.push(toPoint(SPROCKET_OUTER_RADIUS, start + pitch * 0.18))
    points.push(toPoint(SPROCKET_OUTER_RADIUS, start + pitch * 0.5))
    points.push(toPoint(SPROCKET_ROOT_RADIUS, start + pitch * 0.68))
  }
  return `M${points.join('L')}Z`
}

const SPROCKET_PATH = buildSprocketPath()

/**
 * 段階を示す粒の位置を求める（エナメルの下側に弧を描いて並べる）
 */
function getTierDotPositions(totalTierCount: number) {
  const spread = (Math.PI * 0.5 * (totalTierCount - 1)) / 6
  return Array.from({ length: totalTierCount }, (_, index) => {
    const angle =
      Math.PI / 2 +
      spread / 2 -
      (totalTierCount === 1 ? 0 : (spread * index) / (totalTierCount - 1))
    return { cx: 50 + 25 * Math.cos(angle), cy: 50 + 25 * Math.sin(angle) }
  })
}

/**
 * バッジ（アワード1段階分）
 *
 * @remarks
 * バイクのスプロケットをかたどった金属のメダルに、指標のアイコンを入れる。
 * 格（段階）が上がるほどブロンズ → シルバー → ゴールド → プラチナと金属が変わり、
 * 下側の粒でその指標の何段目かを示す。未獲得は色を抜いた影だけを見せ、
 * 何を目指せばいいかは分かるようにする。
 */
export function AwardBadge({
  category,
  title,
  tier,
  achieved,
  size = 'md',
  animate = false,
}: Props) {
  const id = useId()
  const totalTierCount = getAwardDefinition(category).tiers.length
  const grade = getAwardGrade(tier, totalTierCount)
  const Icon = CATEGORY_ICONS[category]
  const metalId = `${id}-metal`
  const bevelId = `${id}-bevel`
  const clipId = `${id}-clip`
  const shineId = `${id}-shine`

  const className = [
    styles.badge,
    styles[size],
    achieved ? styles[GRADE_CLASS_NAMES[grade]] : styles.locked,
    animate && achieved ? styles.reveal : '',
  ]
    .filter(Boolean)
    .join(' ')

  const showsCelebration = size === 'lg' && achieved && animate

  const label = `${title}（${AWARD_GRADE_LABELS[grade]}・${formatAwardTier(tier)}・${achieved ? '獲得済み' : '未獲得'}）`

  return (
    <span className={className} role="img" aria-label={label}>
      {size === 'lg' && achieved && (
        <span className={styles.rays} aria-hidden="true" />
      )}
      {showsCelebration && (
        <span className={styles.burst} aria-hidden="true">
          <span className={styles.halo} />
          <span className={styles.ring} />
          <span className={`${styles.ring} ${styles.ringSecond}`} />
          {Array.from({ length: SPARK_COUNT }, (_, index) => (
            <span
              key={index}
              className={styles.spark}
              style={
                {
                  '--spark-angle': `${(360 / SPARK_COUNT) * index}deg`,
                } as CSSProperties
              }
            />
          ))}
        </span>
      )}
      <svg viewBox="0 0 100 100" className={styles.svg} aria-hidden="true">
        <defs>
          <linearGradient id={metalId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" className={styles.stopLight} />
            <stop offset="0.48" className={styles.stopDark} />
            <stop offset="0.78" className={styles.stopLight} />
            <stop offset="1" className={styles.stopDark} />
          </linearGradient>
          <linearGradient id={bevelId} x1="1" y1="1" x2="0" y2="0">
            <stop offset="0" className={styles.stopLight} />
            <stop offset="1" className={styles.stopDark} />
          </linearGradient>
          <linearGradient id={shineId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" className={styles.stopShineEdge} />
            <stop offset="0.5" className={styles.stopShine} />
            <stop offset="1" className={styles.stopShineEdge} />
          </linearGradient>
          <clipPath id={clipId}>
            <path d={SPROCKET_PATH} />
          </clipPath>
        </defs>

        <path
          d={SPROCKET_PATH}
          className={styles.rim}
          fill={`url(#${metalId})`}
        />
        <circle
          cx="50"
          cy="50"
          r="38"
          className={styles.bevel}
          fill={`url(#${bevelId})`}
        />
        <circle cx="50" cy="50" r="33" className={styles.enamel} />
        <circle cx="50" cy="50" r="30.5" className={styles.innerLine} />

        <Icon
          x={33}
          y={28}
          width={34}
          height={34}
          strokeWidth={2.2}
          className={styles.icon}
        />

        {size !== 'sm' &&
          getTierDotPositions(totalTierCount).map((position, index) => (
            <circle
              key={index}
              cx={position.cx}
              cy={position.cy}
              r="2.1"
              className={index < tier ? styles.dotOn : styles.dotOff}
            />
          ))}

        <path d="M22 30 A34 34 0 0 1 44 14" className={styles.glint} />

        {animate && achieved && (
          <g clipPath={`url(#${clipId})`}>
            <rect
              x="-60"
              y="-10"
              width="40"
              height="120"
              fill={`url(#${shineId})`}
              className={styles.sweep}
            />
          </g>
        )}
      </svg>
    </span>
  )
}

/**
 * バッジの格の名前を、その金属の色で添える札（例: ゴールド）
 */
export function AwardGradeChip({
  category,
  tier,
}: {
  category: AwardCategory
  tier: number
}) {
  const grade = getAwardGrade(tier, getAwardDefinition(category).tiers.length)
  return (
    <span className={`${styles.chip} ${styles[GRADE_CLASS_NAMES[grade]]}`}>
      {AWARD_GRADE_LABELS[grade]}
    </span>
  )
}
