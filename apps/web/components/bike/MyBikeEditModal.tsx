'use client'

import { useEffect, useState } from 'react'
import useSWR, { mutate } from 'swr'
import { ApiV1Error } from '@repo/shared-domain'
import type {
  ApiResponseUserBikeDetail,
  SuccessResponse,
} from '@repo/shared-types'
import { isUnsetDate } from '@repo/shared-utils'
import { ModalBase } from '@/components/common/ModalBase'
import { trackEvent } from '@/lib/analytics'
import { apiPatch, authenticatedFetch } from '@/lib/api/client'
import { mutateAwards } from '@/lib/api/mutateAwards'
import { MyBikeEditForm, type MyBikeEditFormData } from './MyBikeEditForm'

/** 数値入力欄の値を数値にする。空欄なら null */
const toOptionalNumber = (value: string): number | null =>
  value.trim() === '' ? null : Number(value)

interface MyBikeEditModalProps {
  bikeId: string
  onClose: () => void
  onSuccess: () => void
}

export function MyBikeEditModal({
  bikeId,
  onClose,
  onSuccess,
}: MyBikeEditModalProps) {
  const toDateInputValue = (date: string | null): string => {
    if (!date || isUnsetDate(date)) return ''
    return date.slice(0, 10)
  }

  const [initialData, setInitialData] = useState<MyBikeEditFormData | null>(
    null
  )
  const [isDisplacementEditable, setIsDisplacementEditable] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  const { data, isLoading } = useSWR(
    bikeId ? `/api/v1/user-bike/bike/${bikeId}` : null,
    async (url) => {
      const response = await authenticatedFetch(url, { method: 'GET' })
      if (!response.ok) {
        const errorData = await response.json()
        throw new ApiV1Error(
          errorData.errorCode || 'SERVER_ERROR',
          errorData.message || 'エラーが発生しました'
        )
      }
      const json =
        (await response.json()) as SuccessResponse<ApiResponseUserBikeDetail>
      return json.data
    }
  )

  // biome-ignore lint/correctness/useExhaustiveDependencies: toDateInputValue は毎回作り直されるため、data が変わったときだけ初期値を作る
  useEffect(() => {
    if (!data) return
    setInitialData({
      nickname: data.nickname ?? '',
      purchaseDate: toDateInputValue(data.purchaseDate),
      purchasePrice: data.purchasePrice?.toString() ?? '',
      purchaseMileage: data.purchaseMileage?.toString() ?? '',
      totalMileage: data.totalMileage.toString(),
      displacement: data.displacement.toString(),
      etcType: data.etcType ?? '',
    })
    setIsDisplacementEditable(data.bikeId === null)
  }, [data])

  const handleFormSubmit = async (formData: MyBikeEditFormData) => {
    setError('')
    setIsSubmitting(true)

    try {
      await apiPatch(`/api/v1/user-bike/bike/${bikeId}`, {
        nickname: formData.nickname.trim() ? formData.nickname.trim() : null,
        purchaseDate: formData.purchaseDate
          ? new Date(formData.purchaseDate)
          : null,
        // 空欄は null を送り、保存済みの値を消せるようにする
        purchasePrice: toOptionalNumber(formData.purchasePrice),
        purchaseMileage: toOptionalNumber(formData.purchaseMileage),
        totalMileage: Number(formData.totalMileage),
        etcType: formData.etcType === '' ? null : formData.etcType,
        ...(isDisplacementEditable
          ? { displacement: Number(formData.displacement) }
          : {}),
      })
      trackEvent('bike_update', {
        has_nickname: !!formData.nickname.trim(),
        has_purchase_date: !!formData.purchaseDate,
        has_purchase_price: !!formData.purchasePrice.trim(),
        has_purchase_mileage: !!formData.purchaseMileage.trim(),
        etc_type: formData.etcType || 'UNSET',
        is_displacement_editable: isDisplacementEditable,
        displacement_changed:
          isDisplacementEditable &&
          initialData?.displacement !== formData.displacement,
      })

      await Promise.all([
        mutate(`/api/v1/user-bike/bike/${bikeId}`),
        mutate('/api/v1/user-bike/bikes'),
        mutateAwards(),
      ]).catch(() => {})
      onSuccess()
    } catch (err) {
      trackEvent('bike_error', {
        operation: 'update',
        ...(err instanceof ApiV1Error
          ? { error_code: err.errorCode, error_message: err.message }
          : {}),
      })
      setError(err instanceof ApiV1Error ? err.message : 'エラーが発生しました')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <ModalBase title="愛車情報を編集" onClose={onClose}>
      {isLoading && <p>読み込み中...</p>}

      {!isLoading && initialData && (
        <MyBikeEditForm
          initialData={initialData}
          isDisplacementEditable={isDisplacementEditable}
          onSubmit={handleFormSubmit}
          isSubmitting={isSubmitting}
          error={error}
        />
      )}
    </ModalBase>
  )
}
