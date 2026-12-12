import type { UserPlan } from '@repo/shared-types'
import { AccountLimitsValue } from './valueObjects/AccountLimitsValue'

/**
 * バイク登録台数の上限案内文言を、ロール・プラン・プラン取得状態に応じて返す
 *
 * @remarks
 * プラン取得中は台数を含まない案内文言を返す。
 * 台数を含む文言は `AccountLimitsValue.limitMessage('bike')` が生成する。
 */
export function getBikeLimitText(params: {
  isGuest: boolean
  isProfileLoading: boolean
  plan: UserPlan | null | undefined
}): string {
  const { isGuest, isProfileLoading, plan } = params

  if (isGuest) {
    return AccountLimitsValue.from('GUEST', null).limitMessage('bike')
  }
  if (isProfileLoading) {
    return '登録可能な台数を確認しています…'
  }
  return AccountLimitsValue.from('USER', plan ?? null).limitMessage('bike')
}
