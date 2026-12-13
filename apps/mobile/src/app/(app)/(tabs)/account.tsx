import { useRouter } from 'expo-router'
import { Alert, ScrollView, Text, View } from 'react-native'
import { AppButton } from '@/components/ui/AppButton'
import { InfoRow } from '@/components/ui/InfoRow'
import { LinkRow } from '@/components/ui/LinkRow'
import { useAuth } from '@/features/auth/useAuth'
import { useActiveBike } from '@/features/bike/useActiveBike'
import { FONTS, useAppTheme } from '@/theme'

/** 画面内のまとまりの見出し */
function SectionTitle({ children }: { children: string }) {
  const { colors, spacing, fontSizes } = useAppTheme()
  return (
    <Text
      style={{
        color: colors.ink,
        fontFamily: FONTS.display,
        fontSize: fontSizes.lg,
        marginBottom: spacing[2],
      }}
    >
      {children}
    </Text>
  )
}

/**
 * アカウント画面（プロフィールの確認・愛車の管理・ログアウト）
 */
export default function AccountScreen() {
  const router = useRouter()
  const { profile, user, signOut } = useAuth()
  const {
    bikes,
    isLoading: isBikesLoading,
    error: bikesError,
  } = useActiveBike()
  const { colors, spacing, fontSizes } = useAppTheme()

  const handleSignOut = () => {
    Alert.alert('ログアウト', 'ログアウトしますか？', [
      { text: 'キャンセル', style: 'cancel' },
      {
        text: 'ログアウト',
        style: 'destructive',
        onPress: () => void signOut(),
      },
    ])
  }

  return (
    <ScrollView
      contentContainerStyle={{ padding: spacing[6], gap: spacing[6] }}
    >
      <View>
        <SectionTitle>プロフィール</SectionTitle>
        <InfoRow label="ユーザー名" value={profile?.name ?? '—'} />
        <InfoRow label="メールアドレス" value={user?.email ?? '—'} />
      </View>
      <Text style={{ color: colors.inkLight, fontSize: fontSizes.xs }}>
        プロフィールの変更・退会は Web 版から行えます。
      </Text>
      <View>
        <SectionTitle>愛車</SectionTitle>
        <LinkRow
          label="愛車の管理"
          value={
            bikes.length > 0 || (!isBikesLoading && !bikesError)
              ? `${bikes.length}台`
              : undefined
          }
          onPress={() => router.push('/bikes')}
        />
      </View>
      <AppButton label="ログアウト" variant="danger" onPress={handleSignOut} />
    </ScrollView>
  )
}
