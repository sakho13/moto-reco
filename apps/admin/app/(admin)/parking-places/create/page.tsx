'use client'

import { Create, useForm } from '@refinedev/antd'
import type { HttpError } from '@refinedev/core'
import { App, Form } from 'antd'
import type {
  ParkingPlaceDuplicateDetails,
  ParkingPlaceFields,
} from '@repo/shared-types'
import { ParkingPlaceFormFields } from '@/components/ParkingPlaceFormFields'
import { getApiError } from '@/lib/apiError'

type FormValues = ParkingPlaceFields & { force?: boolean }

export default function ParkingPlaceCreatePage() {
  const { modal } = App.useApp()
  const { formProps, saveButtonProps, onFinish } = useForm<
    { id: string },
    HttpError,
    FormValues
  >({
    errorNotification: (error) => {
      const apiError = getApiError(error)
      // 近くに場所があるときは、通知の代わりに確認を出す
      if (apiError?.status === 409) return false
      return {
        type: 'error',
        message: apiError?.message ?? '登録に失敗しました',
      }
    },
    onMutationError: (error, values) => {
      const apiError = getApiError(error)
      if (apiError?.status !== 409) return
      const { candidates } = apiError.details as ParkingPlaceDuplicateDetails
      modal.confirm({
        title: 'すぐ近くに、同じ種類の場所が登録されています',
        content: (
          <ul style={{ paddingLeft: 20 }}>
            {candidates.map((candidate) => (
              <li key={candidate.placeId}>
                <a
                  href={`/parking-places/${candidate.placeId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {candidate.name}
                </a>
                （{candidate.distanceMeters}m先）
              </li>
            ))}
          </ul>
        ),
        okText: '別の場所として登録する',
        cancelText: '戻る',
        onOk: () => {
          void onFinish({ ...(values as FormValues), force: true })
        },
      })
    },
  })

  return (
    <Create saveButtonProps={saveButtonProps}>
      <Form
        {...formProps}
        layout="vertical"
        initialValues={{ kind: 'PARKING' }}
      >
        <ParkingPlaceFormFields />
      </Form>
    </Create>
  )
}
