'use client'

import { type FormEvent, useState } from 'react'
import { ApiV1Error } from '@repo/shared-domain'
import {
  type ApiResponseInsuranceItem,
  INSURANCE_TYPE_NAMES,
  type InsuranceType,
  type InsuranceUpsertRequest,
} from '@repo/shared-types'
import { Button } from '@repo/ui/button'
import { DateInput } from '@repo/ui/dateInput'
import { ErrorMessage } from '@repo/ui/errorMessage'
import { FormField } from '@repo/ui/formField'
import { Input } from '@repo/ui/input'
import { toast } from '@repo/ui/sonner'
import { Textarea } from '@repo/ui/textarea'
import { ModalBase } from '@/components/common/ModalBase'
import {
  createInsurance,
  deleteInsurance,
  updateInsurance,
} from '@/lib/hooks/useInsurances'
import styles from './InsuranceFormModal.module.css'
import { buildRenewalDraft } from './insuranceFormat'

/**
 * モーダルの用途
 *
 * - create: 新しく登録する
 * - edit: 登録済みの契約を直す（削除もここから）
 * - renew: 満了する契約の次の契約を登録する（期間などを引き継いだ状態で開く）
 */
export type InsuranceFormMode =
  | { kind: 'create'; type: InsuranceType }
  | { kind: 'edit'; item: ApiResponseInsuranceItem }
  | { kind: 'renew'; item: ApiResponseInsuranceItem }

type Props = {
  bikeId: string
  mode: InsuranceFormMode
  onClose: () => void
}

type FormState = {
  startDate: string
  endDate: string
  insurerName: string
  policyNumber: string
  premium: string
  coverageNote: string
  memo: string
}

const toInitialState = (mode: InsuranceFormMode): FormState => {
  if (mode.kind === 'edit') {
    const { item } = mode
    return {
      startDate: item.startDate,
      endDate: item.endDate,
      insurerName: item.insurerName ?? '',
      policyNumber: item.policyNumber ?? '',
      premium: item.premium?.toString() ?? '',
      coverageNote: item.coverageNote ?? '',
      memo: item.memo ?? '',
    }
  }
  if (mode.kind === 'renew') {
    const draft = buildRenewalDraft(mode.item)
    return {
      startDate: draft.startDate,
      endDate: draft.endDate,
      insurerName: draft.insurerName ?? '',
      policyNumber: '',
      premium: '',
      coverageNote: draft.coverageNote ?? '',
      memo: '',
    }
  }
  return {
    startDate: '',
    endDate: '',
    insurerName: '',
    policyNumber: '',
    premium: '',
    coverageNote: '',
    memo: '',
  }
}

const getType = (mode: InsuranceFormMode): InsuranceType =>
  mode.kind === 'create' ? mode.type : mode.item.type

const TITLE_SUFFIX: Record<InsuranceFormMode['kind'], string> = {
  create: 'を登録',
  edit: 'を編集',
  renew: 'の更新を登録',
}

const toNullable = (value: string): string | null => {
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

/**
 * 保険（自賠責・任意保険）の登録・編集・更新のモーダル
 *
 * @remarks
 * 必須は開始日と満了日だけ。補償内容は任意保険のときだけ出す。
 * 更新は前の契約を上書きせず、新しい契約として登録する。
 */
export function InsuranceFormModal({ bikeId, mode, onClose }: Props) {
  const type = getType(mode)
  const typeName = INSURANCE_TYPE_NAMES[type]
  const [form, setForm] = useState<FormState>(() => toInitialState(mode))
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const setField = (key: keyof FormState) => (value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')

    if (!form.startDate || !form.endDate) {
      setError('開始日と満了日を入力してください')
      return
    }
    if (form.startDate > form.endDate) {
      setError('満了日は開始日以降の日付を入力してください')
      return
    }

    const request: InsuranceUpsertRequest = {
      type,
      startDate: form.startDate,
      endDate: form.endDate,
      insurerName: toNullable(form.insurerName),
      policyNumber: toNullable(form.policyNumber),
      premium: form.premium === '' ? null : Number(form.premium),
      coverageNote: type === 'VOLUNTARY' ? toNullable(form.coverageNote) : null,
      memo: toNullable(form.memo),
    }

    setIsSubmitting(true)
    try {
      if (mode.kind === 'edit') {
        await updateInsurance(bikeId, mode.item.insuranceId, request)
        toast.success(`${typeName}を更新しました`)
      } else {
        await createInsurance(bikeId, request)
        toast.success(`${typeName}を登録しました`)
      }
      onClose()
    } catch (err) {
      setError(err instanceof ApiV1Error ? err.message : 'エラーが発生しました')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDelete = async () => {
    if (mode.kind !== 'edit') return
    const isConfirmed = window.confirm(
      `この${typeName}を削除しますか？この操作は取り消せません。`
    )
    if (!isConfirmed) return

    setError('')
    setIsDeleting(true)
    try {
      await deleteInsurance(bikeId, mode.item.insuranceId)
      toast.success(`${typeName}を削除しました`)
      onClose()
    } catch (err) {
      setError(err instanceof ApiV1Error ? err.message : 'エラーが発生しました')
    } finally {
      setIsDeleting(false)
    }
  }

  const isBusy = isSubmitting || isDeleting

  return (
    <ModalBase
      title={`${typeName}${TITLE_SUFFIX[mode.kind]}`}
      onClose={onClose}
      layout="sheet"
    >
      {mode.kind === 'renew' && (
        <p className={styles.note}>
          前の契約と同じ期間で入力しています。証書を見て直してください。
        </p>
      )}

      <form onSubmit={handleSubmit} className={styles.form}>
        <div className={styles.dateRow}>
          <FormField label="開始日" htmlFor="insuranceStartDate" required>
            <DateInput
              id="insuranceStartDate"
              value={form.startDate}
              onChange={(e) => setField('startDate')(e.target.value)}
              disabled={isBusy}
              required
            />
          </FormField>
          <FormField label="満了日" htmlFor="insuranceEndDate" required>
            <DateInput
              id="insuranceEndDate"
              value={form.endDate}
              onChange={(e) => setField('endDate')(e.target.value)}
              disabled={isBusy}
              required
            />
          </FormField>
        </div>

        <FormField label="保険会社" htmlFor="insuranceInsurerName">
          <Input
            id="insuranceInsurerName"
            value={form.insurerName}
            onChange={(e) => setField('insurerName')(e.target.value)}
            maxLength={100}
            disabled={isBusy}
            placeholder="例: ○○損保"
          />
        </FormField>

        <FormField
          label={type === 'COMPULSORY' ? '証明書番号' : '証券番号'}
          htmlFor="insurancePolicyNumber"
        >
          <Input
            id="insurancePolicyNumber"
            value={form.policyNumber}
            onChange={(e) => setField('policyNumber')(e.target.value)}
            maxLength={50}
            disabled={isBusy}
            autoComplete="off"
          />
        </FormField>

        <FormField label="保険料 (円)" htmlFor="insurancePremium">
          <Input
            id="insurancePremium"
            type="number"
            inputMode="numeric"
            value={form.premium}
            onChange={(e) => setField('premium')(e.target.value)}
            min="0"
            max="1000000"
            step="1"
            disabled={isBusy}
            placeholder={type === 'COMPULSORY' ? '例: 8760' : '例: 30000'}
          />
        </FormField>

        {type === 'VOLUNTARY' && (
          <FormField
            label="補償内容"
            htmlFor="insuranceCoverageNote"
            helperText="最大500文字"
          >
            <Textarea
              id="insuranceCoverageNote"
              value={form.coverageNote}
              onChange={(e) => setField('coverageNote')(e.target.value)}
              maxLength={500}
              disabled={isBusy}
              placeholder="例: 対人・対物無制限、ロードサービス付き"
              rows={2}
            />
          </FormField>
        )}

        <FormField
          label="メモ"
          htmlFor="insuranceMemo"
          helperText="最大500文字"
        >
          <Textarea
            id="insuranceMemo"
            value={form.memo}
            onChange={(e) => setField('memo')(e.target.value)}
            maxLength={500}
            disabled={isBusy}
            rows={2}
          />
        </FormField>

        {error && <ErrorMessage>{error}</ErrorMessage>}

        <Button
          type="submit"
          disabled={isBusy}
          fullWidth
          loading={isSubmitting}
        >
          {mode.kind === 'edit' ? '保存する' : '登録する'}
        </Button>
      </form>

      {mode.kind === 'edit' && (
        <Button
          type="button"
          onClick={handleDelete}
          disabled={isBusy}
          variant="danger"
          fullWidth
          loading={isDeleting}
          className={styles.deleteButton}
        >
          削除する
        </Button>
      )}
    </ModalBase>
  )
}
