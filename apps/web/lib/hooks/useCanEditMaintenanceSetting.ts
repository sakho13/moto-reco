'use client'

import useSWR from 'swr'
import { AccountLimitsValue } from '@repo/shared-domain'
import { apiGet } from '../api/client'

type CanEditMaintenanceSetting = {
  /** 点検間隔の設定を編集できるか（プロフィール取得前は false） */
  canEdit: boolean
  /** 編集できないときの案内文 */
  deniedMessage: string
  /** プロフィール取得中か */
  isLoading: boolean
}

/**
 * 点検間隔の設定を編集できるユーザーか判定するフック
 *
 * @remarks
 * 判定は `AccountLimitsValue.canUse('editMaintenanceSetting')` を唯一の出所にする。
 * プロフィールの取得が終わるまでは編集不可として扱い、リンクや編集操作を出さない。
 */
export function useCanEditMaintenanceSetting(): CanEditMaintenanceSetting {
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
    canEdit: profile ? limits.canUse('editMaintenanceSetting') : false,
    deniedMessage: limits.featureDeniedMessage('editMaintenanceSetting'),
    isLoading,
  }
}
