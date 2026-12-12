import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Text } from 'react-native'
import { getBikeLimitText } from '@repo/shared-domain'
import { AppButton } from '@/components/ui/AppButton'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { FormScreen } from '@/components/ui/FormScreen'
import { useAuth } from '@/features/auth/useAuth'
import { registerUserBike } from '@/features/bike/bikeApi'
import {
  buildBikeRegisterRequest,
  createEmptyBikeRegisterForm,
  validateBikeRegisterForm,
  type BikeRegisterFormErrors,
} from '@/features/bike/bikeForm'
import { BikeRegisterFormFields } from '@/features/bike/BikeFormFields'
import { useActiveBike } from '@/features/bike/useActiveBike'
import { getErrorMessage } from '@/lib/errorMessage'
import { useAppTheme } from '@/theme'

/**
 * 愛車の登録画面
 */
export default function NewBikeScreen() {
  const router = useRouter()
  const { colors, fontSizes } = useAppTheme()
  const { profile } = useAuth()
  const { selectBike, refreshBikes } = useActiveBike()
  const [values, setValues] = useState(() => createEmptyBikeRegisterForm())
  const [errors, setErrors] = useState<BikeRegisterFormErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async () => {
    setFormError(null)
    const result = validateBikeRegisterForm(values)
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    setErrors({})

    setSubmitting(true)
    try {
      const myUserBikeId = await registerUserBike(
        buildBikeRegisterRequest(result.parsed)
      )
      selectBike(myUserBikeId)
      await refreshBikes()
      router.back()
      router.navigate('/')
    } catch (error: unknown) {
      setFormError(
        getErrorMessage(
          error,
          '愛車を登録できませんでした。もう一度お試しください。'
        )
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <FormScreen>
      <Text style={{ color: colors.inkLight, fontSize: fontSizes.sm }}>
        {getBikeLimitText({
          isGuest: profile?.role === 'GUEST',
          isProfileLoading: profile === null,
          plan: profile?.plan,
        })}
      </Text>
      {formError && <ErrorBanner message={formError} />}
      <BikeRegisterFormFields
        values={values}
        onChange={setValues}
        errors={errors}
        disabled={submitting}
      />
      <AppButton label="登録する" loading={submitting} onPress={handleSubmit} />
    </FormScreen>
  )
}
