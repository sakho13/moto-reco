import { Pressable, Text, View } from 'react-native'
import { FONTS, useAppTheme } from '@/theme'

export type SegmentedControlOption<T> = { label: string; value: T }

type SegmentedControlProps<T> = {
  /** 見出し（省略すると表示しない） */
  label?: string
  /** 切り替え全体の読み上げ名 */
  accessibilityLabel: string
  options: readonly SegmentedControlOption<T>[]
  value: T
  onChange: (value: T) => void
  disabled?: boolean
}

/** 少数の選択肢から1つ選ぶ切り替え */
export function SegmentedControl<T extends string | number | boolean | null>({
  label,
  accessibilityLabel,
  options,
  value,
  onChange,
  disabled = false,
}: SegmentedControlProps<T>) {
  const { colors, spacing, radius, fontSizes, fontWeights } = useAppTheme()

  const control = (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={{
        flexDirection: 'row',
        borderWidth: 1.5,
        borderColor: colors.cloudActive,
        borderRadius: radius.md,
        overflow: 'hidden',
        opacity: disabled ? 0.6 : 1,
      }}
    >
      {options.map((option) => {
        const selected = option.value === value
        return (
          <Pressable
            key={String(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected, disabled }}
            disabled={disabled}
            onPress={() => onChange(option.value)}
            style={{
              flex: 1,
              minHeight: 44,
              alignItems: 'center',
              justifyContent: 'center',
              paddingVertical: spacing[2],
              paddingHorizontal: spacing[1],
              backgroundColor: selected ? colors.product : 'transparent',
            }}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              style={{
                color: selected ? colors.productInk : colors.ink,
                fontSize: fontSizes.sm,
                fontWeight: selected ? fontWeights.bold : fontWeights.normal,
              }}
            >
              {option.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )

  if (!label) return control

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
      {control}
    </View>
  )
}
