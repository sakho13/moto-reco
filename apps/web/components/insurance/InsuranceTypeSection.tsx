'use client'

import type {
  ApiResponseInsuranceItem,
  InsuranceType,
} from '@repo/shared-types'
import { INSURANCE_TYPE_NAMES } from '@repo/shared-types'
import { Button } from '@repo/ui/button'
import styles from './InsuranceTypeSection.module.css'
import {
  canRenewInsurance,
  formatInsurancePeriod,
  formatInsuranceStatus,
  getInsuranceStatusTone,
} from './insuranceFormat'

type Props = {
  type: InsuranceType
  /** この種別の契約（満了日の新しい順） */
  items: readonly ApiResponseInsuranceItem[]
  onCreate: () => void
  onEdit: (item: ApiResponseInsuranceItem) => void
  onRenew: (item: ApiResponseInsuranceItem) => void
}

const TONE_CLASS = {
  normal: styles.statusNormal,
  warning: styles.statusWarning,
  danger: styles.statusDanger,
  muted: styles.statusMuted,
} as const

const SECTION_TEST_ID: Record<InsuranceType, string> = {
  COMPULSORY: 'insurance-compulsory-section',
  VOLUNTARY: 'insurance-voluntary-section',
}

/**
 * 保険の種別ごとの契約の一覧
 *
 * @remarks
 * 契約ごとに期間・期限の状態・保険会社などを出す。満了が近い・過ぎた契約には
 * 「更新を登録」を出し、次の契約を前の契約の内容を引き継いで登録できるようにする。
 */
export function InsuranceTypeSection({
  type,
  items,
  onCreate,
  onEdit,
  onRenew,
}: Props) {
  const typeName = INSURANCE_TYPE_NAMES[type]

  return (
    <section className={styles.section} data-testid={SECTION_TEST_ID[type]}>
      <div className={styles.header}>
        <h2 className={styles.title}>{typeName}</h2>
        <Button variant="cloud" size="sm" onClick={onCreate}>
          {typeName}を登録
        </Button>
      </div>

      {items.length === 0 ? (
        <p className={styles.empty}>まだ登録がありません。</p>
      ) : (
        <ul className={styles.list}>
          {items.map((item) => (
            <li key={item.insuranceId} className={styles.row}>
              <div className={styles.rowMain}>
                <span className={styles.period}>
                  {formatInsurancePeriod(item)}
                </span>
                <span
                  className={TONE_CLASS[getInsuranceStatusTone(item.status)]}
                >
                  {formatInsuranceStatus(item)}
                </span>
              </div>
              <dl className={styles.details}>
                {item.insurerName && (
                  <div className={styles.detail}>
                    <dt>保険会社</dt>
                    <dd>{item.insurerName}</dd>
                  </div>
                )}
                {item.policyNumber && (
                  <div className={styles.detail}>
                    <dt>{type === 'COMPULSORY' ? '証明書番号' : '証券番号'}</dt>
                    <dd>{item.policyNumber}</dd>
                  </div>
                )}
                {item.premium !== null && (
                  <div className={styles.detail}>
                    <dt>保険料</dt>
                    <dd>{item.premium.toLocaleString('ja-JP')}円</dd>
                  </div>
                )}
                {item.coverageNote && (
                  <div className={styles.detail}>
                    <dt>補償内容</dt>
                    <dd>{item.coverageNote}</dd>
                  </div>
                )}
                {item.memo && (
                  <div className={styles.detail}>
                    <dt>メモ</dt>
                    <dd>{item.memo}</dd>
                  </div>
                )}
              </dl>
              <div className={styles.actions}>
                {canRenewInsurance(item.status) && (
                  <Button size="sm" onClick={() => onRenew(item)}>
                    更新を登録
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="quiet"
                  onClick={() => onEdit(item)}
                  aria-label={`${formatInsurancePeriod(item)}の${typeName}を編集`}
                >
                  編集
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
