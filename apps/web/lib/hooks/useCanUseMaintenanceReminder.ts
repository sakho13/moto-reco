'use client'

import useSWR from 'swr'
import { AccountLimitsValue } from '@repo/shared-domain'
import { apiGet } from '../api/client'

type CanUseMaintenanceReminder = {
  /** メンテナンスの通知を受け取り、通知設定を変えられるか（プロフィール取得前は false） */
  canUse: boolean
  /** 使えないときの案内文 */
  deniedMessage: string
  /** プロフィール取得中か */
  isLoading: boolean
}

/**
 * メンテナンスの通知を使えるユーザーか判定するフック
 *
 * @remarks
 * 判定は `AccountLimitsValue.canUse('maintenanceReminder')` を唯一の出所にする。
 * プロフィールの取得が終わるまでは使えないものとして扱う。
 */
export function useCanUseMaintenanceReminder(): CanUseMaintenanceReminder {
  const { data: profile, isLoading } = useSWR(
    '/api/v1/user/profile',
    async (url) => {
      const response = await apiGet(url)
      return response.data
    }
  )

  const limits = profile
    ? AccountLimitsValue.from(profile.role, profile.plan)
    : AccountLimitsValue.from('GUEST', null)

  return {
    canUse: profile ? limits.canUse('maintenanceReminder') : false,
    deniedMessage: limits.featureDeniedMessage('maintenanceReminder'),
    isLoading,
  }
}
