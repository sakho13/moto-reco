'use client'

import { useEffect } from 'react'
import {
  AccountLimitsValue,
  AWARD_GRADE_LABELS,
  getAwardGrade,
} from '@repo/shared-domain'
import {
  type ApiResponseAwardBikeGroup,
  type ApiResponseAwardBook,
  AWARD_GRADES,
  type AwardGrade,
} from '@repo/shared-types'
import { BaseCard } from '@repo/ui/baseCard'
import { AwardCategoryRow } from '@/components/award/AwardCategoryRow'
import { AwardProgressBar } from '@/components/award/AwardProgressBar'
import { trackEvent } from '@/lib/analytics'
import { withAuth } from '@/lib/hoc/withAuth'
import { useAuth } from '@/lib/hooks/useAuth'
import { useAwardBook } from '@/lib/hooks/useAwards'
import styles from './page.module.css'

const BIKE_STATUS_LABEL: Record<ApiResponseAwardBikeGroup['status'], string> = {
  OWN: '',
  RELEASED: '手放した愛車',
  DELETED: '削除した愛車',
}

const GRADE_CLASS_NAMES: Readonly<Record<AwardGrade, string>> = {
  BRONZE: 'bronze',
  SILVER: 'silver',
  GOLD: 'gold',
  PLATINUM: 'platinum',
}

/**
 * 獲得したバッジを格ごとに数える（愛車ごとのバッジは台数分数える）
 */
function countAchievedByGrade(
  book: ApiResponseAwardBook
): Record<AwardGrade, number> {
  const counts: Record<AwardGrade, number> = {
    BRONZE: 0,
    SILVER: 0,
    GOLD: 0,
    PLATINUM: 0,
  }
  const progresses = [
    ...book.userAwards,
    ...book.bikeAwards.flatMap((group) => group.categories),
  ]
  for (const progress of progresses) {
    for (const tier of progress.tiers) {
      if (tier.achievedAt === null) continue
      counts[getAwardGrade(tier.tier, progress.totalTierCount)] += 1
    }
  }
  return counts
}

/**
 * バッジコレクション（集めたバッジの一覧）
 *
 * @remarks
 * ライダーのバッジ（全愛車の合計で集める）と、愛車ごとのバッジを並べる。
 * 未獲得のバッジも色を抜いた影で見せ、次に何を目指せばいいかが分かるようにする。
 * ゲストはバッジを獲得できないため、本登録の案内だけを出す。
 */
function AwardBookPage() {
  const { isGuest } = useAuth()
  const { data, error, isLoading } = useAwardBook()

  useEffect(() => {
    if (isGuest) return
    trackEvent('award_book_view')
  }, [isGuest])

  if (isGuest) {
    return (
      <div className={styles.page}>
        <header className={styles.cover}>
          <h1 className={styles.title}>バッジコレクション</h1>
          <p className={styles.lead}>
            {AccountLimitsValue.from('GUEST', null).featureDeniedMessage(
              'award'
            )}
          </p>
        </header>
      </div>
    )
  }

  if (error) {
    return (
      <div className={styles.page}>
        <p className={styles.message}>バッジの読み込みに失敗しました。</p>
      </div>
    )
  }

  if (isLoading || !data) {
    return (
      <div className={styles.page}>
        <p className={styles.message}>読み込み中…</p>
      </div>
    )
  }

  const overallRate =
    data.totalCount > 0 ? data.achievedCount / data.totalCount : 0
  const gradeCounts = countAchievedByGrade(data)

  return (
    <div className={styles.page}>
      <header className={styles.cover} data-testid="award-book-cover">
        <h1 className={styles.title}>バッジコレクション</h1>
        <p className={styles.lead}>記録を続けて、バッジを集めましょう。</p>
        <p className={styles.total}>
          集めたバッジ
          <span className={styles.totalValue}>{data.achievedCount}</span>
          <span className={styles.totalOf}>／{data.totalCount}</span>
        </p>
        <AwardProgressBar rate={overallRate} label="集めたバッジの割合" />
        <ul className={styles.gradeTally} aria-label="格ごとの集めたバッジ">
          {AWARD_GRADES.map((grade) => (
            <li
              key={grade}
              className={`${styles.gradeItem} ${styles[GRADE_CLASS_NAMES[grade]]}`}
            >
              <span className={styles.gradeMedal} aria-hidden="true" />
              <span className={styles.gradeName}>
                {AWARD_GRADE_LABELS[grade]}
              </span>
              <span className={styles.gradeCount}>{gradeCounts[grade]}</span>
            </li>
          ))}
        </ul>
        {data.nextGoal && (
          <p className={styles.nextGoal}>
            次は
            {data.nextGoal.bikeName ? `${data.nextGoal.bikeName}の` : ''}「
            {data.nextGoal.title}」まで、あと
            {data.nextGoal.remaining.toLocaleString()}
            {data.nextGoal.unit}
          </p>
        )}
      </header>

      <section>
        <BaseCard title="ライダーのバッジ" className={styles.card}>
          <p className={styles.sectionLead}>
            すべての愛車の記録を合わせて集めるバッジです。
          </p>
          {data.userAwards.map((progress) => (
            <AwardCategoryRow key={progress.category} progress={progress} />
          ))}
        </BaseCard>
      </section>

      <section>
        <BaseCard title="愛車ごとのバッジ" className={styles.card}>
          <p className={styles.sectionLead}>
            愛車1台ごとに集めるバッジです。同じバッジも愛車の台数分だけ獲得できます。
          </p>
          {data.bikeAwards.length === 0 ? (
            <p className={styles.message}>
              愛車を登録すると、愛車ごとのバッジを集められます。
            </p>
          ) : (
            data.bikeAwards.map((group) => (
              <div key={group.scopeKey} className={styles.bikeGroup}>
                <h3 className={styles.bikeName}>
                  {group.bikeName}
                  {BIKE_STATUS_LABEL[group.status] && (
                    <span className={styles.bikeStatus}>
                      {BIKE_STATUS_LABEL[group.status]}
                    </span>
                  )}
                </h3>
                {group.categories.map((progress) => (
                  <AwardCategoryRow
                    key={progress.category}
                    progress={progress}
                    headingAs="h4"
                  />
                ))}
              </div>
            ))
          )}
        </BaseCard>
      </section>
    </div>
  )
}

export default withAuth(AwardBookPage)
