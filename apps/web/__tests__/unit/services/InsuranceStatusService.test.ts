import { describe, expect, test } from 'vitest'
import {
  InsuranceStatusService,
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

describe('InsuranceStatusService', () => {
  const service = new InsuranceStatusService()

  describe('evaluate', () => {
    test('満了まで31日以上あれば ACTIVE', () => {
      const target = insurance('a', '2026-05-01', '2027-05-01')
      expect(service.evaluate(target, [target], NOW)).toEqual({
        status: 'ACTIVE',
        isExpired: false,
        daysUntilExpiry: 31,
      })
    })

    test('満了まで30日以内なら EXPIRING_SOON', () => {
      const target = insurance('a', '2026-04-30', '2027-04-30')
      expect(service.evaluate(target, [target], NOW)).toMatchObject({
        status: 'EXPIRING_SOON',
        daysUntilExpiry: 30,
      })
    })

    test('満了日の当日は残り0日で、まだ期限切れではない', () => {
      const target = insurance('a', '2026-03-31', '2027-03-31')
      expect(service.evaluate(target, [target], NOW)).toEqual({
        status: 'EXPIRING_SOON',
        isExpired: false,
        daysUntilExpiry: 0,
      })
    })

    test('満了日を過ぎたら EXPIRED', () => {
      const target = insurance('a', '2026-03-30', '2027-03-30')
      expect(service.evaluate(target, [target], NOW)).toEqual({
        status: 'EXPIRED',
        isExpired: true,
        daysUntilExpiry: -1,
      })
    })

    test('開始日より前なら NOT_STARTED', () => {
      const target = insurance('a', '2027-04-01', '2028-04-01')
      expect(service.evaluate(target, [target], NOW).status).toBe('NOT_STARTED')
    })

    test('JST の暦日で数える（UTC では前日でも JST で翌日なら翌日扱い）', () => {
      // 2027-03-31 23:30 JST = 2027-03-31 14:30 UTC / 2027-04-01 00:30 JST = 2027-03-31 15:30 UTC
      const target = insurance('a', '2026-04-01', '2027-04-01')
      const beforeMidnight = new Date('2027-03-31T14:30:00Z')
      const afterMidnight = new Date('2027-03-31T15:30:00Z')
      expect(
        service.evaluate(target, [target], beforeMidnight).daysUntilExpiry
      ).toBe(1)
      expect(
        service.evaluate(target, [target], afterMidnight).daysUntilExpiry
      ).toBe(0)
    })

    test('満了が近くても、更新済みなら RENEWED', () => {
      const target = insurance('a', '2026-04-10', '2027-04-10')
      const renewal = insurance('b', '2027-04-11', '2028-04-10')
      expect(service.evaluate(target, [target, renewal], NOW).status).toBe(
        'RENEWED'
      )
    })

    test('満了を過ぎていても、更新済みなら RENEWED', () => {
      const target = insurance('a', '2025-03-01', '2027-03-01')
      const renewal = insurance('b', '2027-02-20', '2029-03-01')
      expect(service.evaluate(target, [target, renewal], NOW)).toMatchObject({
        status: 'RENEWED',
        isExpired: true,
      })
    })

    test('有効な契約は、次の契約があっても ACTIVE のまま', () => {
      const target = insurance('a', '2026-06-01', '2027-06-01')
      const renewal = insurance('b', '2027-06-02', '2028-06-01')
      expect(service.evaluate(target, [target, renewal], NOW).status).toBe(
        'ACTIVE'
      )
    })
  })

  describe('isRenewed', () => {
    const target = insurance('a', '2026-04-10', '2027-04-10')

    test('満了日の翌日に始まる後の契約があれば更新済み', () => {
      expect(
        service.isRenewed(target, [insurance('b', '2027-04-11', '2028-04-10')])
      ).toBe(true)
    })

    test('満了日の翌々日以降に始まる契約は更新とみなさない（空白期間がある）', () => {
      expect(
        service.isRenewed(target, [insurance('b', '2027-04-12', '2028-04-12')])
      ).toBe(false)
    })

    test('種別が違う契約は更新とみなさない', () => {
      expect(
        service.isRenewed(target, [
          insurance('b', '2027-04-11', '2028-04-10', 'VOLUNTARY'),
        ])
      ).toBe(false)
    })

    test('満了日が同じか前の契約は更新とみなさない', () => {
      expect(
        service.isRenewed(target, [insurance('b', '2026-04-10', '2027-04-10')])
      ).toBe(false)
    })

    test('自分自身は更新とみなさない', () => {
      expect(service.isRenewed(target, [target])).toBe(false)
    })
  })
})
