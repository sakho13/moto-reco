'use client'

import { Edit, useForm } from '@refinedev/antd'
import { Form } from 'antd'
import { ParkingPlaceFormFields } from '@/components/ParkingPlaceFormFields'
import { getApiError } from '@/lib/apiError'

export default function ParkingPlaceEditPage() {
  const { formProps, saveButtonProps } = useForm({
    redirect: 'show',
    errorNotification: (error) => ({
      type: 'error',
      message: getApiError(error)?.message ?? '保存に失敗しました',
    }),
  })

  return (
    <Edit saveButtonProps={saveButtonProps} canDelete={false}>
      <Form {...formProps} layout="vertical">
        <ParkingPlaceFormFields />
      </Form>
    </Edit>
  )
}
