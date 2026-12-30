'use client'

import { useState } from 'react'
import type { ApiResponseAwardProgress } from '@repo/shared-types'
import { AwardBadge } from './AwardBadge'
import styles from './AwardCategoryRow.module.css'
import { AwardProgressBar } from './AwardProgressBar'
import { AwardShareSheet, type AwardShareTarget } from './AwardShareSheet'
import { formatAwardValue } from './awardGrade'

type Props = {
  progress: ApiResponseAwardProgress
  /** 見出しの要素（ページ内の階層に合わせる） */
  headingAs?: 'h3' | 'h4'
}

/**
 * 指標1つ分のバッジの並び（獲得済みは金属の色、未獲得は色を抜いた影）と次のバッジまでの進み具合
 *
 * @remarks
 * 手放した・削除した愛車では、獲得済みのバッジと獲得した数だけを見せる。
 * 獲得済みのバッジを押すと、そのバッジを共有するシートを開く。
 */
export function AwardCategoryRow({ progress, headingAs = 'h3' }: Props) {
  const Heading = headingAs
  const next = progress.nextTier
  // 今の値が分からない（手放した・削除した愛車）ときは、獲得済みの段階だけが届く
  const isClosed = progress.currentValue === null
  const [shareTarget, setShareTarget] = useState<AwardShareTarget | null>(null)

  return (
    <div className={styles.row}>
      <div className={styles.head}>
        <Heading className={styles.name}>{progress.categoryName}</Heading>
        <span className={styles.count}>
          {isClosed
            ? `${progress.achievedTierCount}個獲得`
            : `${progress.achievedTierCount}/${progress.totalTierCount}`}
        </span>
      </div>

      <ul
        className={styles.stamps}
        aria-label={`${progress.categoryName}のバッジ`}
      >
        {progress.tiers.map((tier) => {
          const { userAwardId } = tier
          return (
            <li key={tier.tier} className={styles.stampItem}>
              {userAwardId !== null && (
                // バッジの画像（名前つき）を読み上げに残すため、包まずに項目全体へ重ねる
                <button
                  type="button"
                  className={styles.shareButton}
                  aria-label={`「${tier.title}」を共有する`}
                  onClick={() =>
                    setShareTarget({
                      userAwardId,
                      title: tier.title,
                      scope: progress.scope,
                    })
                  }
                />
              )}
              <AwardBadge
                category={progress.category}
                title={tier.title}
                tier={tier.tier}
                achieved={tier.achievedAt !== null}
                size="sm"
              />
              <span className={styles.stampTitle}>{tier.title}</span>
              <span className={styles.threshold}>
                {formatAwardValue(tier.threshold, progress.unit)}
              </span>
              {tier.analogy && (
                <span className={styles.analogy}>{tier.analogy}</span>
              )}
            </li>
          )
        })}
      </ul>

      {progress.currentValue === null ? (
        <p className={styles.note}>
          手元にない愛車のため、これから先のバッジは獲得できません。
        </p>
      ) : next ? (
        <div className={styles.next}>
          <p className={styles.nextText}>
            いま {formatAwardValue(progress.currentValue, progress.unit)}。あと
            <span className={styles.nextValue}>
              {formatAwardValue(next.remaining, progress.unit)}
            </span>
            で「{next.title}」
          </p>
          <AwardProgressBar
            rate={next.progressRate}
            label={`${progress.categoryName}の次のバッジ「${next.title}」までの進み具合`}
          />
        </div>
      ) : (
        <p className={styles.note}>このバッジはすべて集めました。</p>
      )}

      {shareTarget && (
        <AwardShareSheet
          target={shareTarget}
          onClose={() => setShareTarget(null)}
        />
      )}
    </div>
  )
}
