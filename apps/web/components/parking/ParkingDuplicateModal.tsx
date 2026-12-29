'use client'

import Link from 'next/link'
import type { ParkingPlaceDuplicateDetails } from '@repo/shared-types'
import { Button } from '@repo/ui/button'
import { ModalBase } from '@/components/common/ModalBase'
import styles from './ParkingNoticeModal.module.css'
import { formatDistance } from './parkingLabels'

/**
 * 登録しようとした位置のすぐ近くに、同じ種類の場所があったときの確認
 */
export function ParkingDuplicateModal({
  candidates,
  isSubmitting,
  onForceCreate,
  onClose,
}: {
  candidates: ParkingPlaceDuplicateDetails['candidates']
  isSubmitting: boolean
  onForceCreate: () => void
  onClose: () => void
}) {
  return (
    <ModalBase
      title="登録済みの場所があります"
      onClose={onClose}
      layout="sheet"
    >
      <div className={styles.content}>
        <p className={styles.text}>
          すぐ近くに、同じ種類の場所が登録されています。
        </p>
        <ul className={styles.candidates}>
          {candidates.map((candidate) => (
            <li key={candidate.placeId}>
              <Link
                href={`/app/parking/${candidate.placeId}`}
                className={styles.candidate}
              >
                <span className={styles.candidateName}>{candidate.name}</span>
                <span className={styles.candidateDistance}>
                  {formatDistance(candidate.distanceMeters)}先
                </span>
                <span className={styles.candidateAction}>この場所を開く</span>
              </Link>
            </li>
          ))}
        </ul>
        <Button
          variant="cloud"
          fullWidth
          onClick={onForceCreate}
          loading={isSubmitting}
        >
          別の場所として登録する
        </Button>
      </div>
    </ModalBase>
  )
}
