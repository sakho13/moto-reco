'use client'

import { useParams, useRouter } from 'next/navigation'
import { useState } from 'react'
import { mutate } from 'swr'
import { ApiV1Error } from '@repo/shared-domain'
import { BaseCard } from '@repo/ui/baseCard'
import { Button } from '@repo/ui/button'
import { toast } from '@repo/ui/sonner'
import {
  TouringForm,
  type TouringFormData,
} from '@/components/touring/TouringForm'
import { trackEvent } from '@/lib/analytics'
import { apiPost } from '@/lib/api/client'
import { mutateAwards } from '@/lib/api/mutateAwards'
import {
  mutateActiveBikeList,
  mutateHistoryLists,
} from '@/lib/api/mutateHistory'
import { withAuth } from '@/lib/hoc/withAuth'

function TouringRegisterPage() {
  const router = useRouter()
  const params = useParams()
  const bikeId = params.id as string

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  const handleFormSubmit = async (formData: TouringFormData) => {
    setError('')
    setIsSubmitting(true)

    try {
      await apiPost(`/api/v1/user-bike/bike/${bikeId}/tourings`, {
        title: formData.title,
        startDate: new Date(formData.startDateTime),
        endDate: new Date(formData.endDateTime),
        ...(formData.startMileage
          ? { startMileage: Number(formData.startMileage) }
          : {}),
        ...(formData.endMileage
          ? { endMileage: Number(formData.endMileage) }
          : {}),
        status: 'COMPLETED',
      })
      trackEvent('touring_create', {
        has_start_mileage: !!formData.startMileage,
        has_end_mileage: !!formData.endMileage,
      })

      await mutate(
        `/api/v1/user-bike/bike/${bikeId}/tourings?sort-by=start-date&sort-order=desc`
      ).catch(() => {})
      await mutateHistoryLists()
      await mutateActiveBikeList()
      await mutateAwards()

      toast.success('ツーリング履歴を登録しました', {
        description: 'ツーリング一覧へ移動します。',
      })
      router.push(`/app/my-bike/${bikeId}/tourings`)
    } catch (err) {
      trackEvent('touring_error', {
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
    <>
      <div className="w-full max-w-md flex flex-row gap-2">
        <Button
          onClick={() => router.push(`/app/my-bike/${bikeId}/tourings`)}
          variant="cloud"
        >
          ← 戻る
        </Button>
      </div>

      <BaseCard title="ツーリングを登録">
        <TouringForm
          onSubmit={handleFormSubmit}
          isSubmitting={isSubmitting}
          error={error}
        />
      </BaseCard>
    </>
  )
}

export default withAuth(TouringRegisterPage)
