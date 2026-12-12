import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker'
import { Platform, Pressable, Text, View } from 'react-native'
import { formatDate } from '@repo/shared-utils'
import { FONTS, useAppTheme } from '@/theme'

type DateFieldProps = {
  /** 入力欄の見出し */
  label: string
  /** 選んだ日付（端末のローカル時刻）。未設定なら null */
  value: Date | null
  onChange: (value: Date | null) => void
  /** 選べる最も新しい日付 */
  maximumDate?: Date
  disabled?: boolean
  /** 入力内容のエラー。あれば下に表示する */
  error?: string | null
}

/** 初期値にする日付（今日。最大日より後なら最大日） */
function initialDate(maximumDate?: Date): Date {
  const today = new Date()
  return maximumDate && today > maximumDate ? maximumDate : today
}

/**
 * 日付だけを選ぶ入力欄（未設定にできる）
 *
 * @remarks
 * iOS の compact 表示は値が無い状態を持てないため、未設定のときは
 * ボタンを置き、押すと日付を入れて選択に進む。
 */
export function DateField({
  label,
  value,
  onChange,
  maximumDate,
  disabled = false,
  error,
}: DateFieldProps) {
  const { colors, spacing, fontSizes, radius, fontWeights } = useAppTheme()

  const openAndroidPicker = () => {
    DateTimePickerAndroid.open({
      value: value ?? initialDate(maximumDate),
      mode: 'date',
      maximumDate,
      onChange: (event: DateTimePickerEvent, date?: Date) => {
        if (event.type === 'set' && date) onChange(date)
      },
    })
  }

  const buttonStyle = {
    flex: 1,
    minHeight: 48,
    justifyContent: 'center' as const,
    borderWidth: 1.5,
    borderColor: error ? colors.danger : colors.cloudActive,
    borderRadius: radius.md,
    paddingHorizontal: spacing[3],
    opacity: disabled ? 0.6 : 1,
  }

  const valueText = (
    <Text
      style={{
        color: value ? colors.ink : colors.inkLight,
        fontSize: fontSizes.md,
      }}
    >
      {value ? formatDate(value) : '未設定'}
    </Text>
  )

  let picker
  if (Platform.OS === 'ios') {
    picker = value ? (
      <DateTimePicker
        accessibilityLabel={label}
        value={value}
        mode="date"
        display="compact"
        locale="ja-JP"
        maximumDate={maximumDate}
        disabled={disabled}
        accentColor={colors.product}
        onChange={(_event: DateTimePickerEvent, date?: Date) => {
          if (date) onChange(date)
        }}
      />
    ) : (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}を選択`}
        disabled={disabled}
        onPress={() => onChange(initialDate(maximumDate))}
        style={buttonStyle}
      >
        {valueText}
      </Pressable>
    )
  } else {
    picker = (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}を変更`}
        disabled={disabled}
        onPress={openAndroidPicker}
        style={buttonStyle}
      >
        {valueText}
      </Pressable>
    )
  }

  return (
    <View style={{ gap: spacing[1] }}>
      <Text
        style={{
          color: colors.ink,
          fontFamily: FONTS.body,
          fontSize: fontSizes.sm,
          fontWeight: fontWeights.medium,
        }}
      >
        {label}
      </Text>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing[3],
        }}
      >
        {picker}
        {value && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${label}をクリア`}
            disabled={disabled}
            onPress={() => onChange(null)}
            style={{
              minHeight: 44,
              justifyContent: 'center',
              paddingHorizontal: spacing[2],
              opacity: disabled ? 0.6 : 1,
            }}
          >
            <Text style={{ color: colors.inkLight, fontSize: fontSizes.sm }}>
              クリア
            </Text>
          </Pressable>
        )}
      </View>
      {error && (
        <Text
          accessibilityLiveRegion="polite"
          style={{ color: colors.danger, fontSize: fontSizes.xs }}
        >
          {error}
        </Text>
      )}
    </View>
  )
}
