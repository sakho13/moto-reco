'use client'

import Link from 'next/link'
import type { ApiResponseUnlockedAward } from '@repo/shared-types'
import { Button } from '@repo/ui/button'
import { ModalBase } from '@/components/common/ModalBase'
import { AwardBadge, AwardGradeChip } from './AwardBadge'
import styles from './AwardUnlockModal.module.css'
import { formatAwardTier } from './awardGrade'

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
 */
export function AwardUnlockModal({ celebration, hasNext, onClose }: Props) {
  const title =
    celebration.kind === 'single'
      ? 'バッジを獲得しました'
      : 'これまでのバッジを獲得しました'

  return (
    <ModalBase title={title} onClose={onClose} size="sm" layout="sheet">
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
      <AwardGradeChip category={award.category} tier={award.tier} />
      <p className={styles.awardTitle}>{award.title}</p>
      <p className={styles.meta}>
        {award.bikeName ? `${award.bikeName}・` : ''}
        {award.categoryName}・{formatAwardTier(award.tier)}／
        {formatAwardTier(award.totalTierCount)}
      </p>
      <p className={styles.description}>
        {award.description}
        {award.analogy ? `（${award.analogy}）` : ''}
      </p>
    </>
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
