'use client'

import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { useActiveBike } from '@/lib/hooks/useActiveBike'
import { useAwardBook } from '@/lib/hooks/useAwards'
import { AwardBadge, AwardGradeChip } from './AwardBadge'
import { AwardProgressBar } from './AwardProgressBar'
import { formatAwardValue } from './awardGrade'
import styles from './NextAwardCard.module.css'

/**
 * ホームの「次のバッジ」
 *
 * @remarks
 * いちばん近い目標を1つだけ見せ、「あと少し」で記録を続けたくなるようにする。
 * 愛車ごとのバッジは、選択中の愛車の分だけを候補にする。
 * 取得中・取得エラーのときと、バッジを獲得できないゲストには何も出さない。
 */
export function NextAwardCard() {
  const { activeBike } = useActiveBike()
  const { data, error } = useAwardBook(activeBike?.myUserBikeId ?? null)

  if (error || !data) return null

  const goal = data.nextGoal

  return (
    <section className={styles.card} data-testid="next-award-card">
      <div className={styles.head}>
        <h2 className={styles.label}>次のバッジ</h2>
        <Link href="/app/awards" className={styles.bookLink}>
          コレクション {data.achievedCount}/{data.totalCount}
          <ChevronRight aria-hidden="true" className={styles.chevron} />
        </Link>
      </div>

      {goal ? (
        <div className={styles.body}>
          <AwardBadge
            category={goal.category}
            title={goal.title}
            tier={goal.tier}
            achieved={false}
            size="sm"
          />
          <div className={styles.text}>
            <AwardGradeChip category={goal.category} tier={goal.tier} />
            <p className={styles.remaining}>
              あと
              <span className={styles.remainingValue}>
                {formatAwardValue(goal.remaining, goal.unit)}
              </span>
              で「{goal.title}」
            </p>
            <p className={styles.detail}>
              {goal.bikeName ? `${goal.bikeName}の` : ''}
              {goal.categoryName}・
              {formatAwardValue(goal.currentValue, goal.unit)}／
              {formatAwardValue(goal.threshold, goal.unit)}
            </p>
            <AwardProgressBar
              rate={goal.progressRate}
              label={`次のバッジ「${goal.title}」までの進み具合`}
            />
          </div>
        </div>
      ) : (
        <p className={styles.complete}>
          いまのバッジはすべて集めました。次の愛車でもバッジを集めましょう。
        </p>
      )}
    </section>
  )
}
