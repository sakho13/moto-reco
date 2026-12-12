import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import useSWR from 'swr'
import type { ApiResponseUserBikeDetail } from '@repo/shared-types'
import { AppButton } from '@/components/ui/AppButton'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { FormScreen } from '@/components/ui/FormScreen'
import { LoadingView } from '@/components/ui/LoadingView'
import { MessageView } from '@/components/ui/MessageView'
import {
  fetchUserBikeDetail,
  getUserBikeDetailPath,
  updateUserBike,
} from '@/features/bike/bikeApi'
import {
  buildBikeUpdateRequest,
  isDisplacementEditable,
  toBikeEditFormValues,
  validateBikeEditForm,
  type BikeEditFormErrors,
} from '@/features/bike/bikeForm'
import { BikeEditFormFields } from '@/features/bike/BikeFormFields'
import { useActiveBike } from '@/features/bike/useActiveBike'
import { getErrorMessage } from '@/lib/errorMessage'

type BikeEditFormProps = {
  bike: ApiResponseUserBikeDetail
  /** 詳細のキャッシュを取り直す */
  onUpdated: () => Promise<unknown>
}

/**
 * 保存済みの愛車の編集フォーム
 *
 * @remarks
 * 読み込んだ愛車を初期値にするため、読み込みが終わってから表示する。
 */
function BikeEditForm({ bike, onUpdated }: BikeEditFormProps) {
  const router = useRouter()
  const { refreshBikes } = useActiveBike()
  const [values, setValues] = useState(() => toBikeEditFormValues(bike))
  const [errors, setErrors] = useState<BikeEditFormErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const displacementEditable = isDisplacementEditable(bike)

  const handleSubmit = async () => {
    setFormError(null)
    const result = validateBikeEditForm(values, {
      isDisplacementEditable: displacementEditable,
    })
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    setErrors({})

    setSubmitting(true)
    try {
      await updateUserBike(
        bike.myUserBikeId,
        buildBikeUpdateRequest(result.parsed, {
          isDisplacementEditable: displacementEditable,
        })
      )
      await Promise.all([refreshBikes(), onUpdated()])
      router.back()
    } catch (error: unknown) {
      setFormError(getErrorMessage(error, '愛車の情報を更新できませんでした。'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <FormScreen>
      {formError && <ErrorBanner message={formError} />}
      <BikeEditFormFields
        values={values}
        onChange={setValues}
        errors={errors}
        disabled={submitting}
        isDisplacementEditable={displacementEditable}
      />
      <AppButton label="保存する" loading={submitting} onPress={handleSubmit} />
    </FormScreen>
  )
}

/**
 * 愛車の編集画面
 */
export default function EditBikeScreen() {
  const { myUserBikeId } = useLocalSearchParams<{ myUserBikeId: string }>()
  const { data, error, isLoading, mutate } = useSWR(
    myUserBikeId ? getUserBikeDetailPath(myUserBikeId) : null,
    fetchUserBikeDetail
  )

  if (isLoading) {
    return <LoadingView />
  }

  if (error || !data) {
    return (
      <MessageView
        title="愛車を読み込めませんでした"
        description={getErrorMessage(
          error,
          'しばらくしてからもう一度お試しください。'
        )}
      >
        <AppButton
          label="もう一度読み込む"
          variant="secondary"
          onPress={() => void mutate()}
        />
      </MessageView>
    )
  }

  return <BikeEditForm bike={data} onUpdated={() => mutate()} />
}
