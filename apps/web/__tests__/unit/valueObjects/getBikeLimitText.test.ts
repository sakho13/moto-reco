import { describe, expect, test } from 'vitest'
import { getBikeLimitText } from '@repo/shared-domain'

describe('getBikeLimitText', () => {
  test('ゲストはゲスト向けの文言', () => {
    expect(
      getBikeLimitText({ isGuest: true, isProfileLoading: false, plan: null })
    ).toBe('ゲストアカウントはバイクを1台まで登録できます')
  })

  test('ゲストでなくプラン取得中は台数を含まない文言', () => {
    expect(
      getBikeLimitText({
        isGuest: false,
        isProfileLoading: true,
        plan: undefined,
      })
    ).toBe('登録可能な台数を確認しています…')
  })

  test('FREE は無料ユーザー向けの文言', () => {
    expect(
      getBikeLimitText({
        isGuest: false,
        isProfileLoading: false,
        plan: 'FREE',
      })
    ).toBe('無料ユーザーはバイクを2台まで登録できます')
  })

  test('PREMIUM はプレミアムユーザー向けの文言', () => {
    expect(
      getBikeLimitText({
        isGuest: false,
        isProfileLoading: false,
        plan: 'PREMIUM',
      })
    ).toBe('プレミアムユーザーはバイクを10台まで登録できます')
  })

  test('plan が null の場合は FREE と同じ文言', () => {
    expect(
      getBikeLimitText({ isGuest: false, isProfileLoading: false, plan: null })
    ).toBe('無料ユーザーはバイクを2台まで登録できます')
  })
})
