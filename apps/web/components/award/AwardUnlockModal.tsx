'use client'

import Link from 'next/link'
import { type CSSProperties, useEffect } from 'react'
import { getAwardGrade } from '@repo/shared-domain'
import type { ApiResponseUnlockedAward, AwardGrade } from '@repo/shared-types'
import { Button } from '@repo/ui/button'
import { ModalBase } from '@/components/common/ModalBase'
import { AwardBadge, AwardGradeChip } from './AwardBadge'
import { AwardProgressBar } from './AwardProgressBar'
import styles from './AwardUnlockModal.module.css'
import { formatAwardTier, formatAwardValue } from './awardGrade'

/**
 * メダルが着地する時刻（秒）
 *
 * @remarks
 * `AwardBadge.module.css` の `--land` と合わせる。文字はこのあとに順に出し、着地で振動させる。
 */
const LANDING_SECONDS: Readonly<Record<AwardGrade, number>> = {
  BRONZE: 0.54,
  SILVER: 0.54,
  GOLD: 0.54,
  PLATINUM: 0.78,
}

/** 文字を1行ずつ出す間隔（秒） */
const TEXT_STAGGER_SECONDS = 0.12

/**
 * 着地したときの振動（ミリ秒。振動と休みを交互に並べる）
 *
 * @remarks
 * 格が上がるほど長く、回数を多くする。振動に対応した端末（Android の Chrome など）だけで動く。
 */
const LANDING_VIBRATIONS: Readonly<Record<AwardGrade, readonly number[]>> = {
  BRONZE: [30],
  SILVER: [30, 60, 30],
  GOLD: [40, 50, 40, 50, 90],
  PLATINUM: [50, 40, 50, 40, 50, 40, 180],
}

/**
 * メダルの着地に合わせて端末を振動させる
 *
 * @remarks
 * 動きを減らす設定のときと、振動に対応していない端末では何もしない。
 */
function useLandingVibration(grade: AwardGrade, key: string) {
  // biome-ignore lint/correctness/useExhaustiveDependencies: バッジが変わったときだけ振動させる
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('vibrate' in navigator)) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setTimeout(() => {
      try {
        navigator.vibrate([...LANDING_VIBRATIONS[grade]])
      } catch {
        // 振動できなくても演出は続ける
      }
    }, LANDING_SECONDS[grade] * 1000)
    return () => window.clearTimeout(timer)
  }, [key])
}

/**
 * 獲得演出1回分
 *
 * - single: 記録したときに獲得したバッジ1つ
 * - retroactive: 初回判定でこれまでの記録から獲得したバッジのまとめ
 */
export type AwardCelebration =
  | { kind: 'single'; award: ApiResponseUnlockedAward }
  | { kind: 'retroactive'; awards: ApiResponseUnlockedAward[] }

type Props = {
  celebration: AwardCelebration
  /** この後にまだ演出が控えているか */
  hasNext: boolean
  onClose: () => void
}

/**
 * バッジを獲得したときの演出
 *
 * @remarks
 * 幅は確認ダイアログ用の `sm`（20rem）ではなく標準の `md`（28rem）にする。
 * `sm` だとタブレット・PC幅で見出しやまとめて並べたバッジの名前が途中で折り返すため。
 * スマホ幅では `layout="sheet"` で下から出るシートになり、幅の指定は効かない。
 */
export function AwardUnlockModal({ celebration, hasNext, onClose }: Props) {
  const title =
    celebration.kind === 'single'
      ? 'バッジを獲得しました'
      : 'これまでのバッジを獲得しました'

  return (
    <ModalBase title={title} onClose={onClose} layout="sheet">
      <div
        className={styles.body}
        data-testid="award-unlock-modal"
        data-award-unlock-modal=""
      >
        {celebration.kind === 'single' ? (
          <SingleAward award={celebration.award} />
        ) : (
          <RetroactiveAwards awards={celebration.awards} />
        )}

        <div className={styles.actions}>
          <Button type="button" fullWidth onClick={onClose}>
            {hasNext ? '次のバッジへ' : '閉じる'}
          </Button>
          <Link
            href="/app/awards"
            className={styles.bookLink}
            onClick={onClose}
          >
            バッジコレクションを見る
          </Link>
        </div>
      </div>
    </ModalBase>
  )
}

function SingleAward({ award }: { award: ApiResponseUnlockedAward }) {
  const grade = getAwardGrade(award.tier, award.totalTierCount)
  const landing = LANDING_SECONDS[grade]
  useLandingVibration(grade, award.userAwardId)

  /** 着地のあと index 番目に出す行の遅れ */
  const stage = (index: number): CSSProperties => ({
    animationDelay: `${landing + 0.1 + index * TEXT_STAGGER_SECONDS}s`,
  })

  return (
    <>
      <div className={styles.stampArea}>
        <AwardBadge
          category={award.category}
          title={award.title}
          tier={award.tier}
          achieved
          size="lg"
          animate
        />
      </div>
      <span className={styles.stage} style={stage(0)}>
        <AwardGradeChip category={award.category} tier={award.tier} />
      </span>
      <p className={`${styles.awardTitle} ${styles.stage}`} style={stage(1)}>
        {award.title}
      </p>
      <p className={`${styles.meta} ${styles.stage}`} style={stage(2)}>
        {award.bikeName ? `${award.bikeName}・` : ''}
        {award.categoryName}・{formatAwardTier(award.tier)}／
        {formatAwardTier(award.totalTierCount)}
      </p>
      <p className={`${styles.description} ${styles.stage}`} style={stage(3)}>
        {award.description}
        {award.analogy ? `（${award.analogy}）` : ''}
      </p>
      <NextTierSummary
        award={award}
        style={stage(4)}
        fillDelay={`${landing + 0.1 + 5 * TEXT_STAGGER_SECONDS}s`}
      />
    </>
  )
}

/**
 * 獲得したバッジの次の段階（あといくつで獲得できるか）
 *
 * @remarks
 * 最上段を獲得したときは、その種類のバッジをすべて獲得したことを見せる。
 * 次の段階を見せない指標（愛車の登録など）や、続けて獲得したときは何も出さない。
 */
function NextTierSummary({
  award,
  style,
  fillDelay,
}: {
  award: ApiResponseUnlockedAward
  style: CSSProperties
  fillDelay: string
}) {
  const owner = award.bikeName ? `${award.bikeName}の` : ''

  if (award.tier === award.totalTierCount) {
    return (
      <p
        className={`${styles.complete} ${styles.stage}`}
        style={style}
        data-testid="award-unlock-complete"
      >
        {owner}「{award.categoryName}」のバッジをすべて獲得しました
      </p>
    )
  }

  const next = award.nextTier
  if (!next || award.currentValue === null) return null

  return (
    <div
      className={`${styles.next} ${styles.stage}`}
      style={style}
      data-testid="award-unlock-next"
    >
      <p className={styles.nextText}>
        次は「{next.title}」まで、あと
        <span className={styles.nextValue}>
          {formatAwardValue(next.remaining, award.unit)}
        </span>
      </p>
      {/* 獲得した直後は前の段階からの進み具合がほぼ 0 になるため、0 からの割合で見せる */}
      <AwardProgressBar
        rate={award.currentValue / next.threshold}
        label={`次のバッジ「${next.title}」までの進み具合`}
        fillDelay={fillDelay}
      />
      <p className={styles.nextDetail}>
        {formatAwardValue(award.currentValue, award.unit)}／
        {formatAwardValue(next.threshold, award.unit)}
      </p>
    </div>
  )
}

function RetroactiveAwards({ awards }: { awards: ApiResponseUnlockedAward[] }) {
  return (
    <>
      <p className={styles.description}>
        これまでの記録から、バッジを{awards.length}個獲得しました。
        <br />
        次のバッジを目指して、記録を続けましょう。
      </p>
      <ul className={styles.stampGrid} aria-label="獲得したバッジ">
        {awards.map((award, index) => (
          <li
            key={award.userAwardId}
            className={styles.stampItem}
            style={{ animationDelay: `${index * 0.12}s` }}
          >
            <AwardBadge
              category={award.category}
              title={award.title}
              tier={award.tier}
              achieved
              size="sm"
              animate
            />
            <span className={styles.stampTitle}>{award.title}</span>
            {award.bikeName && (
              <span className={styles.stampCaption}>{award.bikeName}</span>
            )}
          </li>
        ))}
      </ul>
    </>
  )
}
