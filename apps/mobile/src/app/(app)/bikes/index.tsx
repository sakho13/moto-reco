import { useRouter } from 'expo-router'
import { useState } from 'react'
import { FlatList, RefreshControl, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AppButton } from '@/components/ui/AppButton'
import { LoadingView } from '@/components/ui/LoadingView'
import { MessageView } from '@/components/ui/MessageView'
import { BikeListItem } from '@/features/bike/BikeListItem'
import { useActiveBike } from '@/features/bike/useActiveBike'
import { getErrorMessage } from '@/lib/errorMessage'
import { useAppTheme } from '@/theme'

/**
 * 愛車の一覧画面
 */
export default function BikeListScreen() {
  const router = useRouter()
  const { colors, spacing } = useAppTheme()
  const insets = useSafeAreaInsets()
  const { bikes, activeBike, isLoading, error, refreshBikes } = useActiveBike()
  const [isRefreshing, setIsRefreshing] = useState(false)

  const handleRefresh = async () => {
    setIsRefreshing(true)
    try {
      await refreshBikes()
    } finally {
      setIsRefreshing(false)
    }
  }

  if (isLoading) {
    return <LoadingView />
  }

  if (error) {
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
          onPress={() => void refreshBikes()}
        />
      </MessageView>
    )
  }

  const registerButton = (
    <AppButton
      label="愛車を登録"
      variant={bikes.length === 0 ? 'primary' : 'secondary'}
      onPress={() => router.push('/bikes/new')}
    />
  )

  return (
    <FlatList
      data={bikes}
      keyExtractor={(item) => item.myUserBikeId}
      renderItem={({ item }) => (
        <BikeListItem
          bike={item}
          isActive={item.myUserBikeId === activeBike?.myUserBikeId}
          onPress={() => router.push(`/bikes/${item.myUserBikeId}`)}
        />
      )}
      ListEmptyComponent={
        <MessageView
          title="愛車が登録されていません"
          description="最初の1台を登録しましょう。"
        >
          {registerButton}
        </MessageView>
      }
      ListFooterComponent={
        bikes.length > 0 ? (
          <View style={{ padding: spacing[4] }}>{registerButton}</View>
        ) : undefined
      }
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={() => void handleRefresh()}
          tintColor={colors.product}
          colors={[colors.product]}
        />
      }
      contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom }}
    />
  )
}
