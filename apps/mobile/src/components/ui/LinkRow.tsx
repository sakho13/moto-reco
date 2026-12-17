import ChevronRight from 'lucide-react-native/icons/chevron-right'
import { Pressable, Text } from 'react-native'
import { useAppTheme } from '@/theme'

type LinkRowProps = {
  label: string
  /** 右側に添える補足 */
  value?: string
  onPress: () => void
}

/** 別の画面へ進む1行 */
export function LinkRow({ label, value, onPress }: LinkRowProps) {
  const { colors, spacing, fontSizes } = useAppTheme()
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing[2],
        paddingVertical: spacing[3],
        borderBottomWidth: 1,
        borderBottomColor: colors.cloud,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Text style={{ flex: 1, color: colors.ink, fontSize: fontSizes.md }}>
        {label}
      </Text>
      {value !== undefined && (
        <Text style={{ color: colors.inkLight, fontSize: fontSizes.sm }}>
          {value}
        </Text>
      )}
      <ChevronRight color={colors.inkLight} size={18} />
    </Pressable>
  )
}
