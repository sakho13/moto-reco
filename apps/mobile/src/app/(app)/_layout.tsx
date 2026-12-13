import { Stack } from 'expo-router'
import { ActiveBikeProvider } from '@/features/bike/ActiveBikeProvider'
import { FuelLogsProvider } from '@/features/fuelLog/FuelLogsProvider'
import { useAppTheme } from '@/theme'

/**
 * ログイン後の画面のまとまり
 */
export default function AppLayout() {
  const { colors } = useAppTheme()
  return (
    <ActiveBikeProvider>
      <FuelLogsProvider>
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.ink,
            headerShadowVisible: false,
            contentStyle: { backgroundColor: colors.background },
            headerBackButtonDisplayMode: 'minimal',
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="fuel-logs/new"
            options={{ title: '給油を記録', presentation: 'modal' }}
          />
          <Stack.Screen
            name="fuel-logs/[fuelLogId]"
            options={{ title: '給油の記録' }}
          />
          <Stack.Screen name="bikes/index" options={{ title: '愛車' }} />
          <Stack.Screen
            name="bikes/new"
            options={{ title: '愛車を登録', presentation: 'modal' }}
          />
          <Stack.Screen
            name="bikes/[myUserBikeId]/index"
            options={{ title: '愛車の詳細' }}
          />
          <Stack.Screen
            name="bikes/[myUserBikeId]/edit"
            options={{ title: '愛車を編集', presentation: 'modal' }}
          />
        </Stack>
      </FuelLogsProvider>
    </ActiveBikeProvider>
  )
}
