import { describe, expect, test } from 'vitest'
import { getReminderLink } from '@/components/notification/reminderLink'

describe('getReminderLink', () => {
  test('メンテナンス通知は、マイバイクの点検予定へのリンクになる', () => {
    expect(
      getReminderLink({
        type: 'BIKE_MAINTENANCE_REMINDER',
        metadata: { myUserBikeId: 'bike-1', items: [] },
      })
    ).toEqual({ href: '/app/my-bike/bike-1', label: '点検予定を見る' })
  })

  test('保険の満了通知は、マイバイクの保険の画面へのリンクになる', () => {
    expect(
      getReminderLink({
        type: 'BIKE_INSURANCE_REMINDER',
        metadata: { myUserBikeId: 'bike-1', items: [] },
      })
    ).toEqual({ href: '/app/my-bike/bike-1/insurances', label: '保険を見る' })
  })

  test('マイバイクIDはURLに使える形にする', () => {
    expect(
      getReminderLink({
        type: 'BIKE_INSURANCE_REMINDER',
        metadata: { myUserBikeId: 'a/b?c' },
      })?.href
    ).toBe('/app/my-bike/a%2Fb%3Fc/insurances')
  })

  test.each([
    [
      'フォロー通知',
      { type: 'FOLLOWED' as const, metadata: { myUserBikeId: 'bike-1' } },
    ],
    [
      'metadata がない',
      { type: 'BIKE_INSURANCE_REMINDER' as const, metadata: null },
    ],
    [
      'マイバイクIDが空',
      {
        type: 'BIKE_MAINTENANCE_REMINDER' as const,
        metadata: { myUserBikeId: '' },
      },
    ],
    [
      'マイバイクIDが文字列でない',
      {
        type: 'BIKE_INSURANCE_REMINDER' as const,
        metadata: { myUserBikeId: 1 },
      },
    ],
  ])('%sなら null', (_label, notification) => {
    expect(getReminderLink(notification)).toBeNull()
  })
})
