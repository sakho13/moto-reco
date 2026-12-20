import type { ApiResponseAwardProgress } from '@repo/shared-types'
import { AwardBadge } from './AwardBadge'
import styles from './AwardCategoryRow.module.css'
import { AwardProgressBar } from './AwardProgressBar'
import { formatAwardValue } from './awardGrade'

type Props = {
  progress: ApiResponseAwardProgress
  /** 見出しの要素（ページ内の階層に合わせる） */
  headingAs?: 'h3' | 'h4'
}

/**
 * 指標1つ分のバッジの並び（獲得済みは金属の色、未獲得は色を抜いた影）と次のバッジまでの進み具合
 */
export function AwardCategoryRow({ progress, headingAs = 'h3' }: Props) {
  const Heading = headingAs
  const next = progress.nextTier

  return (
    <div className={styles.row}>
      <div className={styles.head}>
        <Heading className={styles.name}>{progress.categoryName}</Heading>
        <span className={styles.count}>
          {progress.achievedTierCount}/{progress.totalTierCount}
        </span>
      </div>

      <ul
        className={styles.stamps}
        aria-label={`${progress.categoryName}のバッジ`}
      >
        {progress.tiers.map((tier) => (
          <li key={tier.tier} className={styles.stampItem}>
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
        ))}
      </ul>

      {progress.currentValue === null ? (
        <p className={styles.note}>
          手放した愛車のため、新しいバッジは付きません。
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
    </div>
  )
}
