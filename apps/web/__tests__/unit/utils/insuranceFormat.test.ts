import { describe, expect, test } from 'vitest'
import {
  addMonthsToDateOnly,
  buildRenewalDraft,
  canRenewInsurance,
  formatInsurancePeriod,
  formatInsuranceStatus,
  getInsuranceStatusTone,
} from '@/components/insurance/insuranceFormat'

describe('insuranceFormat', () => {
  test('formatInsurancePeriod は日付をそのままスラッシュ区切りにする', () => {
    expect(
      formatInsurancePeriod({ startDate: '2026-04-01', endDate: '2028-04-01' })
    ).toBe('2026/04/01 〜 2028/04/01')
  })

  test.each([
    ['NOT_STARTED', 100, '開始前'],
    ['ACTIVE', 100, '有効'],
    ['EXPIRING_SOON', 12, '満了まであと12日'],
    ['EXPIRING_SOON', 0, '今日で満了'],
    ['EXPIRED', -3, '満了から3日'],
    ['RENEWED', -3, '更新済み'],
  ] as const)(
    'formatInsuranceStatus(%s, %i) は「%s」',
    (status, days, label) => {
      expect(formatInsuranceStatus({ status, daysUntilExpiry: days })).toBe(
        label
      )
    }
  )

  test('満了が近い・過ぎたものだけ強調し、更新を勧める', () => {
    expect(getInsuranceStatusTone('EXPIRING_SOON')).toBe('warning')
    expect(getInsuranceStatusTone('EXPIRED')).toBe('danger')
    expect(getInsuranceStatusTone('RENEWED')).toBe('muted')
    expect(getInsuranceStatusTone('ACTIVE')).toBe('normal')
    expect(canRenewInsurance('EXPIRING_SOON')).toBe(true)
    expect(canRenewInsurance('EXPIRED')).toBe(true)
    expect(canRenewInsurance('RENEWED')).toBe(false)
    expect(canRenewInsurance('ACTIVE')).toBe(false)
  })

  describe('addMonthsToDateOnly', () => {
    test('月を足す（年をまたぐ）', () => {
      expect(addMonthsToDateOnly('2026-11-15', 3)).toBe('2027-02-15')
    })

    test('足した先に同じ日がなければ月末にそろえる', () => {
      expect(addMonthsToDateOnly('2027-01-31', 1)).toBe('2027-02-28')
      expect(addMonthsToDateOnly('2027-02-29', 12)).toBe('2028-02-29')
    })
  })

  test('buildRenewalDraft は満了日から同じ月数の契約を作る', () => {
    expect(
      buildRenewalDraft({
        type: 'COMPULSORY',
        startDate: '2026-04-01',
        endDate: '2028-04-01',
        insurerName: 'テスト損保',
        coverageNote: null,
      })
    ).toEqual({
      type: 'COMPULSORY',
      startDate: '2028-04-01',
      endDate: '2030-04-01',
      insurerName: 'テスト損保',
      coverageNote: null,
    })
  })

  test('buildRenewalDraft は1か月未満の契約でも1か月以上にする', () => {
    expect(
      buildRenewalDraft({
        type: 'VOLUNTARY',
        startDate: '2026-04-01',
        endDate: '2026-04-20',
        insurerName: null,
        coverageNote: '対人',
      }).endDate
    ).toBe('2026-05-20')
  })
})
