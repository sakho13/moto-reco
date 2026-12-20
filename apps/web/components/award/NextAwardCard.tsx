'use client'

import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { formatAwardValue } from './awardGrade'
import { AwardProgressBar } from './AwardProgressBar'
import { AwardStamp } from './AwardStamp'
import styles from './NextAwardCard.module.css'
import { useActiveBike } from '@/lib/hooks/useActiveBike'
import { useAwardBook } from '@/lib/hooks/useAwards'

/**
 * ホームの「次の判子」
 *
 * @remarks
 * いちばん近い目標を1つだけ見せ、「あと少し」で記帳を続けたくなるようにする。
 * 愛車ごとの判子は、選択中の愛車の分だけを候補にする。
 * 取得中・取得エラーのときは何も出さない。
 */
export function NextAwardCard() {
  const { activeBike } = useActiveBike()
  const { data, error } = useAwardBook(activeBike?.myUserBikeId ?? null)

  if (error || !data) return null

  const goal = data.nextGoal

  return (
    <section className={styles.card} data-testid="next-award-card">
      <div className={styles.head}>
        <h2 className={styles.label}>次の判子</h2>
        <Link href="/app/awards" className={styles.bookLink}>
          走行手帳 {data.achievedCount}/{data.totalCount}
          <ChevronRight aria-hidden="true" className={styles.chevron} />
        </Link>
      </div>

      {goal ? (
        <div className={styles.body}>
          <AwardStamp
            title={goal.title}
            tier={goal.tier}
            achieved={false}
            size="sm"
          />
          <div className={styles.text}>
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
              label={`次の判子「${goal.title}」までの進み具合`}
            />
          </div>
        </div>
      ) : (
        <p className={styles.complete}>
          いまの判子はすべて集めました。次の愛車でも判子を集めましょう。
        </p>
      )}
    </section>
  )
}
