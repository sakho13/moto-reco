'use client'

import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import {
  type ApiResponseInsuranceItem,
  INSURANCE_TYPE_NAMES,
  INSURANCE_TYPES,
} from '@repo/shared-types'
import {
  formatDateOnly,
  formatInsuranceStatus,
  getInsuranceStatusTone,
} from '@/components/insurance/insuranceFormat'
import { useInsurances } from '@/lib/hooks/useInsurances'
import styles from './InsuranceSummarySection.module.css'

type Props = {
  bikeId: string
}

const TONE_CLASS = {
  normal: styles.value,
  warning: styles.valueWarning,
  danger: styles.valueDanger,
  muted: styles.valueMuted,
} as const

/**
 * 種別ごとに、いま見るべき契約を返す
 *
 * @remarks
 * 一覧は満了日の新しい順なので、開始前（次の契約）を飛ばした最初の契約が今の契約になる。
 * 開始前の契約しかなければそれを返す。
 */
export function pickCurrentInsurance(
  items: readonly ApiResponseInsuranceItem[]
): ApiResponseInsuranceItem | null {
  return items.find((item) => item.status !== 'NOT_STARTED') ?? items[0] ?? null
}

/**
 * 愛車カルテの「保険」
 *
 * @remarks
 * 自賠責保険と任意保険の、今の契約の満了日と期限の状態を1行ずつ出す。
 * 満了が近い・過ぎた契約は色で目立たせる。取得中・取得エラー時はセクションごと出さない。
 */
export function InsuranceSummarySection({ bikeId }: Props) {
  const { data, error } = useInsurances(bikeId)

  if (error || data === undefined) return null

  return (
    <section className={styles.section} data-testid="insurance-summary-section">
      <h2 className={styles.title}>保険</h2>
      <ul className={styles.list}>
        {INSURANCE_TYPES.map((type) => {
          const current = pickCurrentInsurance(
            data.insurances.filter((item) => item.type === type)
          )
          return (
            <li key={type} className={styles.row}>
              <span className={styles.name}>{INSURANCE_TYPE_NAMES[type]}</span>
              {current ? (
                <span className={styles.summary}>
                  <span className={styles.endDate}>
                    {formatDateOnly(current.endDate)} 満了
                  </span>
                  <span
                    className={
                      TONE_CLASS[getInsuranceStatusTone(current.status)]
                    }
                  >
                    {formatInsuranceStatus(current)}
                  </span>
                </span>
              ) : (
                <span className={styles.valueMuted}>未登録</span>
              )}
            </li>
          )
        })}
      </ul>
      <div className={styles.footer}>
        <Link
          href={`/app/my-bike/${bikeId}/insurances`}
          className={styles.footerLink}
        >
          保険を見る
          <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
        </Link>
      </div>
    </section>
  )
}
