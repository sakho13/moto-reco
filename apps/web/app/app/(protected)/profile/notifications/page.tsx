'use client'

import { useRouter } from 'next/navigation'
import useSWR from 'swr'
import { ApiV1Error } from '@repo/shared-domain'
import { BaseCard } from '@repo/ui/baseCard'
import { Button } from '@repo/ui/button'
import { ErrorMessage } from '@repo/ui/errorMessage'
import { InsuranceReminderSettingForm } from '@/components/notification-setting/InsuranceReminderSettingForm'
import { MaintenanceReminderSettingForm } from '@/components/notification-setting/MaintenanceReminderSettingForm'
import { apiGet } from '@/lib/api/client'
import { withAuth } from '@/lib/hoc/withAuth'
import { useCanUseMaintenanceReminder } from '@/lib/hooks/useCanUseMaintenanceReminder'
import { useNotificationSetting } from '@/lib/hooks/useNotificationSetting'
import styles from './page.module.css'

function NotificationSettingsPage() {
  const router = useRouter()
  const {
    canUse,
    deniedMessage,
    isLoading: isProfileLoading,
  } = useCanUseMaintenanceReminder()
  const { data: profile } = useSWR('/api/v1/user/profile', async (url) => {
    const response = await apiGet(url)
    return response.data
  })
  const { data, error, isLoading, mutate } = useNotificationSetting(canUse)

  /**
   * 通知の種類ごとのフォームを、読み込み・利用不可・エラーの状態とあわせて出す
   */
  const renderReminderForm = (
    renderForm: (setting: NonNullable<typeof data>) => React.ReactNode
  ) => {
    if (isProfileLoading || (isLoading && !data)) {
      return <p className={styles.loadingText}>読み込み中...</p>
    }
    if (!canUse) {
      return (
        <p className={styles.notice} role="note">
          {deniedMessage}
        </p>
      )
    }
    if (error || !data) {
      return (
        <div className={styles.errorBox}>
          <ErrorMessage>
            {error instanceof ApiV1Error
              ? error.message
              : '通知設定の取得に失敗しました'}
          </ErrorMessage>
          <Button variant="cloud" onClick={() => mutate()}>
            再試行
          </Button>
        </div>
      )
    }
    return renderForm(data)
  }

  const hasNotificationEmail = Boolean(profile?.notificationEmail)

  return (
    <div className={styles.page}>
      <div className={styles.topBar}>
        <Button onClick={() => router.push('/app/profile')} variant="cloud">
          ← 戻る
        </Button>
      </div>

      <h1 className={styles.title}>通知設定</h1>

      <BaseCard title="メンテナンスの通知">
        <div className={styles.cardBody}>
          <p className={styles.description}>
            点検の時期が近い項目と過ぎた項目を、1日1回まとめて知らせます。
          </p>
          {renderReminderForm((setting) => (
            <MaintenanceReminderSettingForm
              setting={setting.maintenanceReminder}
              hasNotificationEmail={hasNotificationEmail}
            />
          ))}
        </div>
      </BaseCard>

      <BaseCard title="保険の満了の通知">
        <div className={styles.cardBody}>
          <p className={styles.description}>
            自賠責保険・任意保険の満了日が近いものと過ぎたものを、1日1回まとめて知らせます。
          </p>
          {renderReminderForm((setting) => (
            <InsuranceReminderSettingForm
              setting={setting.insuranceReminder}
              hasNotificationEmail={hasNotificationEmail}
            />
          ))}
        </div>
      </BaseCard>
    </div>
  )
}

export default withAuth(NotificationSettingsPage)
