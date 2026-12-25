'use client'

import { useState } from 'react'
import useSWR, { mutate } from 'swr'
import { ApiV1Error } from '@repo/shared-domain'
import type {
  ApiResponseUserBikeDetail,
  MaintenanceType,
  SuccessResponse,
} from '@repo/shared-types'
import { toast } from '@repo/ui/sonner'
import { ModalBase } from '@/components/common/ModalBase'
import { trackEvent } from '@/lib/analytics'
import { apiPost, authenticatedFetch } from '@/lib/api/client'
import { mutateAwards } from '@/lib/api/mutateAwards'
import { mutateActiveBikeList } from '@/lib/api/mutateHistory'
import {
  MaintenanceLogForm,
  type MaintenanceLogFormData,
} from './MaintenanceLogForm'

type MaintenanceLogRegisterModalProps = {
  bikeId: string
  onClose: () => void
  onSuccess: () => void
  /** 最初から選んでおく項目 */
  initialSelectedItems?: readonly MaintenanceType[]
}

export function MaintenanceLogRegisterModal({
  bikeId,
  onClose,
  onSuccess,
  initialSelectedItems,
}: MaintenanceLogRegisterModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  const { data: bike } = useSWR(
    bikeId ? `/api/v1/user-bike/bike/${bikeId}` : null,
    async (url) => {
      const response = await authenticatedFetch(url, { method: 'GET' })
      if (!response.ok) {
        const errorData = await response.json()
        throw new ApiV1Error(
          errorData.errorCode || 'SERVER_ERROR',
          errorData.message || 'バイク情報の取得に失敗しました'
        )
      }
      const json =
        (await response.json()) as SuccessResponse<ApiResponseUserBikeDetail>
      return json.data
    }
  )

  const handleFormSubmit = async (formData: MaintenanceLogFormData) => {
    setError('')
    setIsSubmitting(true)

    try {
      const memo = formData.memo.trim()
      await apiPost(`/api/v1/user-bike/bike/${bikeId}/maintenance-logs`, {
        performedAt: new Date(formData.performedAt),
        mileage: Number(formData.mileage),
        memo: memo.length > 0 ? memo : null,
        items: formData.selectedItems.map((type) => ({
          maintenanceType: type,
          value: null,
        })),
        updateTotalMileage: formData.updateTotalMileage,
      })
      trackEvent('maintenance_log_create', {
        has_memo: memo.length > 0,
        item_count: formData.selectedItems.length,
        update_total_mileage: formData.updateTotalMileage,
      })

      await mutate(`/api/v1/user-bike/bike/${bikeId}/maintenance-logs`).catch(
        () => {}
      )
      await mutateActiveBikeList()
      await mutateAwards()
      toast.success('メンテナンス履歴を登録しました')
      onSuccess()
    } catch (err) {
      trackEvent('maintenance_log_error', {
        operation: 'create',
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
    <ModalBase title="メンテナンス履歴を登録" onClose={onClose}>
      <MaintenanceLogForm
        onSubmit={handleFormSubmit}
        isSubmitting={isSubmitting}
        error={error}
        totalMileage={bike?.totalMileage}
        initialSelectedItems={initialSelectedItems}
      />
    </ModalBase>
  )
}
