'use client'

import Link from 'next/link'
import useSWR from 'swr'
import { BaseCard } from '@repo/ui/baseCard'
import { FooterCard } from '@/components/FooterCard'
import { useGuideTour } from '@/components/guideTour/GuideTourProvider'
import { LogoutButton } from '@/components/Navigation/LogoutButton'
import { ProfileCard } from '@/components/ProfileCard'
import { apiGet } from '@/lib/api/client'
import { withAuth } from '@/lib/hoc/withAuth'
import { useAuth } from '@/lib/hooks/useAuth'
import { useAwardBook } from '@/lib/hooks/useAwards'
import { canUsePhotos } from '@/lib/utils/photoAccess'

function ProfileEditPage() {
  const { isGuest } = useAuth()
  const { startReplay } = useGuideTour()

  const { data } = useSWR('/api/v1/user/profile', async (url) => {
    const response = await apiGet(url)
    return response.data
  })
  const showsPhotos = canUsePhotos(data?.role)
  const { data: awardBook } = useAwardBook()

  return (
    <div className="w-full max-w-md flex flex-col gap-4">
      <ProfileCard />

      <BaseCard title="オプション">
        <div className="flex flex-col">
          <Link
            href="/app/profile/account"
            className="flex justify-between items-center text-sm py-2 border-b last:border-b-0"
          >
            <span>{isGuest ? '認証情報' : '認証情報・退会'}</span>
            <span style={{ color: 'var(--color-inkLight)' }}>›</span>
          </Link>
          {!isGuest && (
            <Link
              href="/app/awards"
              className="flex justify-between items-center text-sm py-2 border-b last:border-b-0"
            >
              <span>
                バッジコレクション
                {awardBook && (
                  <span
                    className="ml-2 text-xs"
                    style={{ color: 'var(--color-inkLight)' }}
                  >
                    {awardBook.achievedCount}/{awardBook.totalCount}
                  </span>
                )}
              </span>
              <span style={{ color: 'var(--color-inkLight)' }}>›</span>
            </Link>
          )}
          <Link
            href="/app/profile/notifications"
            className="flex justify-between items-center text-sm py-2 border-b last:border-b-0"
          >
            <span>通知設定</span>
            <span style={{ color: 'var(--color-inkLight)' }}>›</span>
          </Link>
          {showsPhotos && (
            <Link
              href="/app/photos"
              className="flex justify-between items-center text-sm py-2 border-b last:border-b-0"
            >
              <span>フォト</span>
              <span style={{ color: 'var(--color-inkLight)' }}>›</span>
            </Link>
          )}
          {!isGuest && (
            <Link
              href="/app/profile/plan"
              className="flex justify-between items-center text-sm py-2 border-b last:border-b-0"
            >
              <span>プラン</span>
              <span style={{ color: 'var(--color-inkLight)' }}>›</span>
            </Link>
          )}
          <button
            type="button"
            onClick={startReplay}
            className="flex justify-between items-center text-sm py-2 border-b last:border-b-0 text-left cursor-pointer"
          >
            <span>使い方の案内を見る</span>
            <span style={{ color: 'var(--color-inkLight)' }}>›</span>
          </button>
          <Link
            href="/docs/mcp"
            className="flex justify-between items-center text-sm py-2 border-b last:border-b-0"
          >
            <span>MCP接続方法</span>
            <span style={{ color: 'var(--color-inkLight)' }}>›</span>
          </Link>
        </div>
      </BaseCard>

      <LogoutButton />

      <FooterCard />
    </div>
  )
}

export default withAuth(ProfileEditPage)
