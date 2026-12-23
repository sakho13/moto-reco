import { describe, expect, test } from 'vitest'
import {
  INSURANCE_EXPIRED_REMINDER_WINDOW_DAYS,
  InsuranceReminderEvaluationService,
  type InsuranceStatusTarget,
} from '@repo/shared-domain'
import { createInsuranceId } from '@repo/shared-types'

/** 2027-03-31 09:00 JST（UTC では 2027-03-31 00:00） */
const NOW = new Date('2027-03-31T00:00:00Z')

const insurance = (
  id: string,
  startDate: string,
  endDate: string,
  type: InsuranceStatusTarget['type'] = 'COMPULSORY'
): InsuranceStatusTarget => ({
  insuranceId: createInsuranceId(id),
  type,
  startDate,
  endDate,
})

describe('InsuranceReminderEvaluationService', () => {
  const service = new InsuranceReminderEvaluationService()
  const evaluate = (
    insurances: InsuranceStatusTarget[],
    options: {
      daysBefore?: number
      now?: Date
      sentKeys?: Parameters<typeof service.evaluate>[0]['sentKeys']
    } = {}
  ) =>
    service.evaluate({
      now: options.now ?? NOW,
      insurances,
      daysBefore: options.daysBefore ?? 30,
      sentKeys: options.sentKeys ?? [],
    })

  test('満了日まで何日前の設定以内なら UPCOMING で知らせ、送った記録のキーを返す', () => {
    const result = evaluate([insurance('a', '2026-04-30', '2027-04-30')])

    expect(result.reminders).toEqual([
      {
        insuranceId: 'a',
        type: 'COMPULSORY',
        typeName: '自賠責保険',
        stage: 'UPCOMING',
        endDate: '2027-04-30',
        remainingDays: 30,
      },
    ])
    expect(result.keysToRecord).toEqual([
      { insuranceId: 'a', stage: 'UPCOMING' },
    ])
  })

  test('満了日まで何日前の設定より先なら知らせない', () => {
    expect(
      evaluate([insurance('a', '2026-05-01', '2027-05-01')]).reminders
    ).toEqual([])
    expect(
      evaluate([insurance('a', '2026-04-15', '2027-04-15')], {
        daysBefore: 14,
      }).reminders
    ).toEqual([])
  })

  test('満了日当日は UPCOMING（残り0日）', () => {
    expect(
      evaluate([insurance('a', '2026-03-31', '2027-03-31')]).reminders[0]
    ).toMatchObject({ stage: 'UPCOMING', remainingDays: 0 })
  })

  test('JST の暦日で判定する（UTC では前日の 15:00 以降は翌日扱い）', () => {
    const result = evaluate([insurance('a', '2026-03-30', '2027-03-30')], {
      now: new Date('2027-03-30T15:00:00Z'),
    })
    expect(result.reminders[0]).toMatchObject({
      stage: 'EXPIRED',
      remainingDays: -1,
    })
  })

  test(`満了日を過ぎて${INSURANCE_EXPIRED_REMINDER_WINDOW_DAYS}日以内なら EXPIRED、それより前なら知らせない`, () => {
    expect(
      evaluate([insurance('a', '2026-03-01', '2027-03-01')]).reminders[0]
    ).toMatchObject({ stage: 'EXPIRED', remainingDays: -30 })
    expect(
      evaluate([insurance('a', '2026-02-28', '2027-02-28')]).reminders
    ).toEqual([])
  })

  test('同じ種類で、より後に満了する契約があれば知らせない', () => {
    const old = insurance('old', '2025-04-10', '2027-04-10')
    const renewed = insurance('new', '2027-04-10', '2029-04-10')
    expect(evaluate([old, renewed]).reminders).toEqual([])

    // 期間が空いていても、後の契約があれば知らせない
    const expired = insurance('expired', '2026-03-20', '2027-03-20')
    const later = insurance('later', '2027-06-01', '2028-06-01')
    expect(evaluate([expired, later]).reminders).toEqual([])
  })

  test('ほかの種類の契約は更新とみなさない', () => {
    const compulsory = insurance('c', '2025-04-10', '2027-04-10')
    const voluntary = insurance('v', '2027-04-10', '2028-04-10', 'VOLUNTARY')

    expect(
      evaluate([compulsory, voluntary]).reminders.map((r) => r.insuranceId)
    ).toEqual(['c'])
  })

  test('開始日より前の契約は知らせない', () => {
    expect(
      evaluate([insurance('a', '2027-04-01', '2027-04-20')]).reminders
    ).toEqual([])
  })

  test('同じ保険・同じ段階の送った記録があれば知らせない', () => {
    const target = insurance('a', '2026-04-10', '2027-04-10')

    expect(
      evaluate([target], {
        sentKeys: [{ insuranceId: createInsuranceId('a'), stage: 'UPCOMING' }],
      }).reminders
    ).toEqual([])
  })

  test('UPCOMING を送っていても、満了後は EXPIRED で改めて知らせる', () => {
    const target = insurance('a', '2026-03-20', '2027-03-20')

    expect(
      evaluate([target], {
        sentKeys: [{ insuranceId: createInsuranceId('a'), stage: 'UPCOMING' }],
      }).keysToRecord
    ).toEqual([{ insuranceId: 'a', stage: 'EXPIRED' }])
  })
})
