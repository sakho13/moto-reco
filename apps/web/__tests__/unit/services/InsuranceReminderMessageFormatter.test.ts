import { describe, expect, test } from 'vitest'
import {
  type InsuranceReminderItem,
  InsuranceReminderMessageFormatter,
} from '@repo/shared-domain'
import { createInsuranceId } from '@repo/shared-types'

const NBSP = '\u00A0'

const item = (
  overrides: Partial<InsuranceReminderItem> = {}
): InsuranceReminderItem => ({
  insuranceId: createInsuranceId('a'),
  type: 'COMPULSORY',
  typeName: '自賠責保険',
  stage: 'UPCOMING',
  endDate: '2027-04-30',
  remainingDays: 30,
  ...overrides,
})

describe('InsuranceReminderMessageFormatter', () => {
  const formatter = new InsuranceReminderMessageFormatter()

  test('満了日が近い保険だけなら、タイトルは「満了日が近づいています」', () => {
    expect(formatter.title('CB400SF', [item()])).toBe(
      'CB400SFの保険の満了日が近づいています'
    )
  })

  test('満了した保険があれば、タイトルはそれを優先する', () => {
    expect(
      formatter.title('CB400SF', [
        item(),
        item({ stage: 'EXPIRED', remainingDays: -3 }),
      ])
    ).toBe('CB400SFに満了した保険があります')
  })

  test.each([
    [30, `2027年4月30日${NBSP}満了（あと${NBSP}30日）`],
    [0, `2027年4月30日${NBSP}満了（今日まで）`],
    [-3, `2027年4月30日${NBSP}満了（3日経過）`],
  ])('残り%i日の detail', (remainingDays, expected) => {
    expect(formatter.detail(item({ remainingDays }))).toBe(expected)
  })

  test('本文は満了したものを先に1件1行で並べ、新しい契約の登録を促す', () => {
    const body = formatter.body([
      item({ typeName: '任意保険', type: 'VOLUNTARY' }),
      item({ stage: 'EXPIRED', remainingDays: -1, endDate: '2027-03-30' }),
    ])

    expect(body.split('\n')).toEqual([
      `自賠責保険　2027年3月30日${NBSP}満了（1日経過）`,
      `任意保険　2027年4月30日${NBSP}満了（あと${NBSP}30日）`,
      '',
      '更新の手続きを済ませたら、新しい契約を登録してください',
    ])
  })
})
