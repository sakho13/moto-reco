import { Text, View } from 'react-native'
import { useAppTheme } from '@/theme'

/** 見出しと値の1行 */
export function InfoRow({ label, value }: { label: string; value: string }) {
  const { colors, spacing, fontSizes } = useAppTheme()
  return (
    <View
      style={{
        paddingVertical: spacing[3],
        borderBottomWidth: 1,
        borderBottomColor: colors.cloud,
        gap: spacing[1],
      }}
    >
      <Text style={{ color: colors.inkLight, fontSize: fontSizes.xs }}>
        {label}
      </Text>
      <Text style={{ color: colors.ink, fontSize: fontSizes.md }}>{value}</Text>
    </View>
  )
}
