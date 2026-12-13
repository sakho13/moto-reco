import { Stack, useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, RefreshControl, ScrollView, Text } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import useSWR from 'swr'
import { ApiV1Error } from '@repo/shared-domain'
import { ETC_DEVICE_TYPE_LABELS } from '@repo/shared-types'
import { getBikeDisplayName } from '@repo/shared-utils'
import { AppButton } from '@/components/ui/AppButton'
import { InfoRow } from '@/components/ui/InfoRow'
import { LoadingView } from '@/components/ui/LoadingView'
import { MessageView } from '@/components/ui/MessageView'
import {
  fetchUserBikeDetail,
  getUserBikeDetailPath,
} from '@/features/bike/bikeApi'
import { formatPurchaseDate } from '@/features/bike/bikeForm'
import { getErrorMessage } from '@/lib/errorMessage'
import { FONTS, useAppTheme } from '@/theme'

const UNSET = '未設定'

/**
 * 愛車の詳細画面
 */
export default function BikeDetailScreen() {
  const router = useRouter()
  const { colors, spacing, fontSizes, fontWeights } = useAppTheme()
  const insets = useSafeAreaInsets()
  const { myUserBikeId } = useLocalSearchParams<{ myUserBikeId: string }>()
  const { data, error, isLoading, mutate } = useSWR(
    myUserBikeId ? getUserBikeDetailPath(myUserBikeId) : null,
    fetchUserBikeDetail
  )
  const [isRefreshing, setIsRefreshing] = useState(false)

  const handleRefresh = async () => {
    setIsRefreshing(true)
    try {
      await mutate()
    } finally {
      setIsRefreshing(false)
    }
  }

  if (isLoading) {
    return <LoadingView />
  }

  if (!data) {
    if (error instanceof ApiV1Error && error.errorCode === 'NOT_FOUND') {
      return (
        <MessageView
          title="愛車が見つかりません"
          description="削除されたか、別のアカウントの愛車です。"
        />
      )
    }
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

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="愛車の情報を編集"
              hitSlop={8}
              onPress={() => router.push(`/bikes/${myUserBikeId}/edit`)}
            >
              <Text
                style={{
                  color: colors.product,
                  fontSize: fontSizes.md,
                  fontWeight: fontWeights.bold,
                }}
              >
                編集
              </Text>
            </Pressable>
          ),
        }}
      />
      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => void handleRefresh()}
            tintColor={colors.product}
            colors={[colors.product]}
          />
        }
        contentContainerStyle={{
          padding: spacing[4],
          paddingBottom: spacing[4] + insets.bottom,
          gap: spacing[2],
        }}
      >
        <Text
          style={{
            color: colors.ink,
            fontFamily: FONTS.display,
            fontSize: fontSizes.xl,
            marginBottom: spacing[2],
          }}
        >
          {getBikeDisplayName(data)}
        </Text>
        <InfoRow label="ニックネーム" value={data.nickname ?? UNSET} />
        <InfoRow label="排気量" value={`${data.displacement}cc`} />
        <InfoRow
          label="現在の走行距離"
          value={`${data.totalMileage.toLocaleString()}km`}
        />
        <InfoRow
          label="購入日"
          value={formatPurchaseDate(data.purchaseDate) ?? UNSET}
        />
        <InfoRow
          label="購入価格"
          value={
            data.purchasePrice !== null
              ? `¥${data.purchasePrice.toLocaleString()}`
              : UNSET
          }
        />
        <InfoRow
          label="購入時走行距離"
          value={
            data.purchaseMileage !== null
              ? `${data.purchaseMileage.toLocaleString()}km`
              : UNSET
          }
        />
        <InfoRow
          label="ETC車載器"
          value={data.etcType ? ETC_DEVICE_TYPE_LABELS[data.etcType] : UNSET}
        />
        <InfoRow label="給油の記録" value={`${data.fuelLogCount}件`} />
      </ScrollView>
    </>
  )
}
