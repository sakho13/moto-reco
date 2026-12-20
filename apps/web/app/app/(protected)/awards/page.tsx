'use client'

import { useEffect } from 'react'
import type { ApiResponseAwardBikeGroup } from '@repo/shared-types'
import { BaseCard } from '@repo/ui/baseCard'
import { AwardCategoryRow } from '@/components/award/AwardCategoryRow'
import { AwardProgressBar } from '@/components/award/AwardProgressBar'
import { trackEvent } from '@/lib/analytics'
import { withAuth } from '@/lib/hoc/withAuth'
import { useAwardBook } from '@/lib/hooks/useAwards'
import styles from './page.module.css'

const BIKE_STATUS_LABEL: Record<ApiResponseAwardBikeGroup['status'], string> = {
  OWN: '',
  RELEASED: '手放した愛車',
  DELETED: '削除した愛車',
}

/**
 * 走行手帳（集めたバッジの一覧）
 *
 * @remarks
 * ライダーのバッジ（全愛車の合計で集める）と、愛車ごとのバッジを並べる。
 * 未獲得のバッジも薄い枠で見せ、次に何を目指せばいいかが分かるようにする。
 */
function AwardBookPage() {
  const { data, error, isLoading } = useAwardBook()

  useEffect(() => {
    trackEvent('award_book_view')
  }, [])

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

  return (
    <div className={styles.page}>
      <header className={styles.cover} data-testid="award-book-cover">
        <h1 className={styles.title}>走行手帳</h1>
        <p className={styles.lead}>記帳を続けて、バッジを集めましょう。</p>
        <p className={styles.total}>
          集めたバッジ
          <span className={styles.totalValue}>{data.achievedCount}</span>
          <span className={styles.totalOf}>／{data.totalCount}</span>
        </p>
        <AwardProgressBar rate={overallRate} label="集めたバッジの割合" />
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
        <BaseCard title="ライダーのバッジ">
          <p className={styles.sectionLead}>
            すべての愛車の記録を合わせて集めるバッジです。
          </p>
          {data.userAwards.map((progress) => (
            <AwardCategoryRow key={progress.category} progress={progress} />
          ))}
        </BaseCard>
      </section>

      <section>
        <BaseCard title="愛車ごとのバッジ">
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
