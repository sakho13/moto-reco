'use client'

import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { useAwardBook } from '@/lib/hooks/useAwards'
import { AwardCategoryRow } from './AwardCategoryRow'
import styles from './BikeAwardsSection.module.css'

type Props = {
  bikeId: string
}

/**
 * 愛車カルテの「この愛車のバッジ」
 *
 * @remarks
 * 愛車ごとのバッジ（オドメーターなど）を、その愛車の分だけ並べる。
 * 取得中・取得エラーのときと、バッジを獲得できないゲストには何も出さない。
 */
export function BikeAwardsSection({ bikeId }: Props) {
  const { data, error } = useAwardBook(bikeId)

  if (error || !data) return null
  const group = data.bikeAwards.find((g) => g.myUserBikeId === bikeId)
  if (!group) return null

  return (
    <section className={styles.section} data-testid="bike-awards-section">
      <div className={styles.head}>
        <h2 className={styles.title}>この愛車のバッジ</h2>
        <Link href="/app/awards" className={styles.bookLink}>
          バッジコレクションを見る
          <ChevronRight aria-hidden="true" className={styles.chevron} />
        </Link>
      </div>
      {group.categories.map((progress) => (
        <AwardCategoryRow key={progress.category} progress={progress} />
      ))}
    </section>
  )
}
