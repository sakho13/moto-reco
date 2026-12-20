import { View } from 'react-native'
import {
  ETC_DEVICE_TYPE_LABELS,
  ETC_DEVICE_TYPES,
  type EtcDeviceType,
} from '@repo/shared-types'
import {
  BIKE_NICKNAME_MAX_LENGTH,
  sanitizeBikeNumericInput,
  type BikeEditFormErrors,
  type BikeEditFormValues,
  type BikeNumericField,
  type BikeRegisterFormErrors,
  type BikeRegisterFormValues,
} from './bikeForm'
import { AppTextField } from '@/components/ui/AppTextField'
import { DateField } from '@/components/ui/DateField'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { useAppTheme } from '@/theme'

type BikeRegisterFormFieldsProps = {
  values: BikeRegisterFormValues
  onChange: (values: BikeRegisterFormValues) => void
  errors: BikeRegisterFormErrors
  disabled?: boolean
}

type BikeEditFormFieldsProps = {
  values: BikeEditFormValues
  onChange: (values: BikeEditFormValues) => void
  errors: BikeEditFormErrors
  disabled?: boolean
  /** 排気量を編集できる愛車か */
  isDisplacementEditable: boolean
}

/** ETC車載器の選択肢（未設定を含む） */
const ETC_TYPE_OPTIONS: { label: string; value: EtcDeviceType | null }[] = [
  { label: '未設定', value: null },
  ...ETC_DEVICE_TYPES.map((type) => ({
    label: ETC_DEVICE_TYPE_LABELS[type],
    value: type,
  })),
]

/** 愛車の登録フォームの入力欄 */
export function BikeRegisterFormFields({
  values,
  onChange,
  errors,
  disabled = false,
}: BikeRegisterFormFieldsProps) {
  const { spacing } = useAppTheme()

  const setNumericField = (field: BikeNumericField, raw: string) => {
    onChange({ ...values, [field]: sanitizeBikeNumericInput(field, raw) })
  }

  return (
    <View style={{ gap: spacing[5] }}>
      <AppTextField
        label="排気量"
        required
        unit="cc"
        value={values.displacement}
        onChangeText={(raw) => setNumericField('displacement', raw)}
        error={errors.displacement}
        keyboardType="number-pad"
        placeholder="400"
        editable={!disabled}
      />
      <AppTextField
        label="ニックネーム"
        required
        value={values.nickname}
        onChangeText={(nickname) => onChange({ ...values, nickname })}
        error={errors.nickname}
        maxLength={BIKE_NICKNAME_MAX_LENGTH}
        placeholder="バイクの愛称"
        editable={!disabled}
      />
      <DateField
        label="購入日"
        value={values.purchaseDate}
        onChange={(purchaseDate) => onChange({ ...values, purchaseDate })}
        maximumDate={new Date()}
        disabled={disabled}
        error={errors.purchaseDate}
      />
      <AppTextField
        label="購入価格"
        unit="円"
        value={values.purchasePrice}
        onChangeText={(raw) => setNumericField('purchasePrice', raw)}
        error={errors.purchasePrice}
        keyboardType="number-pad"
        editable={!disabled}
      />
      <AppTextField
        label="購入時走行距離"
        unit="km"
        value={values.purchaseMileage}
        onChangeText={(raw) => setNumericField('purchaseMileage', raw)}
        error={errors.purchaseMileage}
        keyboardType="number-pad"
        editable={!disabled}
      />
      <AppTextField
        label="現在の走行距離"
        required
        unit="km"
        value={values.totalMileage}
        onChangeText={(raw) => setNumericField('totalMileage', raw)}
        error={errors.totalMileage}
        keyboardType="number-pad"
        editable={!disabled}
      />
    </View>
  )
}

/** 愛車の編集フォームの入力欄 */
export function BikeEditFormFields({
  values,
  onChange,
  errors,
  disabled = false,
  isDisplacementEditable,
}: BikeEditFormFieldsProps) {
  const { spacing } = useAppTheme()

  const setNumericField = (field: BikeNumericField, raw: string) => {
    onChange({ ...values, [field]: sanitizeBikeNumericInput(field, raw) })
  }

  return (
    <View style={{ gap: spacing[5] }}>
      <AppTextField
        label="ニックネーム"
        value={values.nickname}
        onChangeText={(nickname) => onChange({ ...values, nickname })}
        error={errors.nickname}
        maxLength={BIKE_NICKNAME_MAX_LENGTH}
        placeholder="バイクの愛称"
        editable={!disabled}
      />
      <AppTextField
        label="現在の走行距離"
        required
        unit="km"
        value={values.totalMileage}
        onChangeText={(raw) => setNumericField('totalMileage', raw)}
        error={errors.totalMileage}
        keyboardType="number-pad"
        editable={!disabled}
      />
      <DateField
        label="購入日"
        value={values.purchaseDate}
        onChange={(purchaseDate) => onChange({ ...values, purchaseDate })}
        maximumDate={new Date()}
        disabled={disabled}
        error={errors.purchaseDate}
      />
      <AppTextField
        label="購入価格"
        unit="円"
        value={values.purchasePrice}
        onChangeText={(raw) => setNumericField('purchasePrice', raw)}
        error={errors.purchasePrice}
        keyboardType="number-pad"
        editable={!disabled}
      />
      <AppTextField
        label="購入時走行距離"
        unit="km"
        value={values.purchaseMileage}
        onChangeText={(raw) => setNumericField('purchaseMileage', raw)}
        error={errors.purchaseMileage}
        keyboardType="number-pad"
        editable={!disabled}
      />
      <SegmentedControl
        label="ETC車載器"
        accessibilityLabel="ETC車載器"
        options={ETC_TYPE_OPTIONS}
        value={values.etcType}
        onChange={(etcType) => onChange({ ...values, etcType })}
        disabled={disabled}
      />
      <AppTextField
        label="排気量"
        required
        unit="cc"
        value={values.displacement}
        onChangeText={(raw) => setNumericField('displacement', raw)}
        error={errors.displacement}
        keyboardType="number-pad"
        editable={!disabled && isDisplacementEditable}
        helperText={
          isDisplacementEditable
            ? undefined
            : '登録済みモデルのため、排気量は編集できません。'
        }
      />
    </View>
  )
}
