'use client'

import { type FormEvent, useState } from 'react'
import { ApiV1Error } from '@repo/shared-domain'
import {
  PARKING_FLAG_NOTE_MAX,
  PARKING_PLACE_FLAG_REASONS,
  type ParkingPlaceFlagReason,
} from '@repo/shared-types'
import { Button } from '@repo/ui/button'
import { ErrorMessage } from '@repo/ui/errorMessage'
import { FormField } from '@repo/ui/formField'
import { toast } from '@repo/ui/sonner'
import { Textarea } from '@repo/ui/textarea'
import { ModalBase } from '@/components/common/ModalBase'
import { trackEvent } from '@/lib/analytics'
import { flagParkingPlace } from '@/lib/hooks/useParkingPlaces'
import styles from './ParkingFlagModal.module.css'
import { FLAG_REASON_LABELS } from './parkingLabels'

/**
 * 場所の問題（存在しない・私有地など）を報告するシート
 */
export function ParkingFlagModal({
  placeId,
  onClose,
}: {
  placeId: string
  onClose: () => void
}) {
  const [reason, setReason] = useState<ParkingPlaceFlagReason | null>(null)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!reason) return
    setError('')
    setIsSubmitting(true)
    try {
      await flagParkingPlace(placeId, { reason, note })
      trackEvent('parking_place_flag', { reason })
      toast.success('問題を報告しました')
      onClose()
    } catch (err) {
      setError(err instanceof ApiV1Error ? err.message : '報告に失敗しました')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <ModalBase title="問題を報告" onClose={onClose} layout="sheet">
      <form onSubmit={handleSubmit} className={styles.form}>
        <fieldset className={styles.reasons} disabled={isSubmitting}>
          <legend className={styles.legend}>この場所の問題</legend>
          {PARKING_PLACE_FLAG_REASONS.map((value) => (
            <label key={value} className={styles.reason}>
              <input
                type="radio"
                name="parkingFlagReason"
                value={value}
                checked={reason === value}
                onChange={() => setReason(value)}
              />
              {FLAG_REASON_LABELS[value]}
            </label>
          ))}
        </fieldset>
        <FormField
          label="メモ"
          htmlFor="parkingFlagNote"
          helperText={`最大${PARKING_FLAG_NOTE_MAX}文字`}
        >
          <Textarea
            id="parkingFlagNote"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={PARKING_FLAG_NOTE_MAX}
            rows={2}
            disabled={isSubmitting}
          />
        </FormField>
        {error && <ErrorMessage>{error}</ErrorMessage>}
        <Button
          type="submit"
          fullWidth
          disabled={!reason}
          loading={isSubmitting}
        >
          送信する
        </Button>
      </form>
    </ModalBase>
  )
}
