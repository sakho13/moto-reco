import ChevronRight from 'lucide-react-native/icons/chevron-right'
import { Pressable, Text, View } from 'react-native'
import type { ApiResponseUserBikeDetail } from '@repo/shared-types'
import { getBikeDisplayMeta, getBikeDisplayName } from '@repo/shared-utils'
import { FONTS, useAppTheme } from '@/theme'

type BikeListItemProps = {
  bike: ApiResponseUserBikeDetail
  /** 給油履歴で選択中の愛車か */
  isActive: boolean
  onPress: () => void
}

/**
 * 愛車一覧の1行
 */
export function BikeListItem({ bike, isActive, onPress }: BikeListItemProps) {
  const { colors, spacing, fontSizes, radius } = useAppTheme()
  const name = getBikeDisplayName(bike)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name} の詳細を開く`}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing[3],
        paddingVertical: spacing[4],
        paddingHorizontal: spacing[4],
        backgroundColor: pressed ? colors.cloud : 'transparent',
        borderBottomWidth: 1,
        borderBottomColor: colors.cloud,
      })}
    >
      <View style={{ flex: 1, gap: spacing[1] }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing[2],
          }}
        >
          <Text
            numberOfLines={1}
            style={{
              flexShrink: 1,
              color: colors.ink,
              fontFamily: FONTS.display,
              fontSize: fontSizes.lg,
            }}
          >
            {name}
          </Text>
          {isActive && (
            <Text
              style={{
                color: colors.product,
                borderColor: colors.product,
                borderWidth: 1,
                borderRadius: radius.sm,
                paddingHorizontal: spacing[1],
                fontSize: fontSizes.xs,
              }}
            >
              選択中
            </Text>
          )}
        </View>
        <Text style={{ color: colors.inkLight, fontSize: fontSizes.sm }}>
          {getBikeDisplayMeta(bike)}
        </Text>
      </View>
      <ChevronRight color={colors.inkLight} size={18} />
    </Pressable>
  )
}
