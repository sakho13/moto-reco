import { describe, expect, test } from 'vitest'
import { ApiV1Error, InsuranceEntity } from '@repo/shared-domain'
import {
  createInsuranceId,
  createMyUserBikeId,
  type Insurance,
} from '@repo/shared-types'

const base: Insurance = {
  insuranceId: createInsuranceId('insurance-1'),
  myUserBikeId: createMyUserBikeId('bike-1'),
  type: 'VOLUNTARY',
  startDate: '2026-04-01',
  endDate: '2027-04-01',
  insurerName: 'テスト損保',
  policyNumber: 'P-123',
  premium: 30000,
  coverageNote: '対人・対物無制限',
  memo: null,
  createdAt: new Date('2026-04-01T00:00:00Z'),
  updatedAt: new Date('2026-04-01T00:00:00Z'),
}

describe('InsuranceEntity', () => {
  test('正しい値で作成できる', () => {
    const entity = new InsuranceEntity(base)
    expect(entity.id).toBe('insurance-1')
    expect(entity.startDate).toBe('2026-04-01')
    expect(entity.endDate).toBe('2027-04-01')
    expect(entity.toJson()).toEqual(base)
  })

  test('開始日と満了日が同じ日でも作成できる', () => {
    expect(
      () => new InsuranceEntity({ ...base, endDate: '2026-04-01' })
    ).not.toThrow()
  })

  test('満了日が開始日より前ならエラー', () => {
    expect(
      () => new InsuranceEntity({ ...base, endDate: '2026-03-31' })
    ).toThrow(ApiV1Error)
  })

  test('日付が YYYY-MM-DD 形式でなければエラー', () => {
    expect(
      () => new InsuranceEntity({ ...base, startDate: '2026/04/01' })
    ).toThrow('保険期間の日付はYYYY-MM-DD形式である必要があります')
  })

  test('保険料が負・小数ならエラー', () => {
    expect(() => new InsuranceEntity({ ...base, premium: -1 })).toThrow(
      ApiV1Error
    )
    expect(() => new InsuranceEntity({ ...base, premium: 1.5 })).toThrow(
      ApiV1Error
    )
  })

  test('自賠責保険に補償内容は指定できない', () => {
    expect(() => new InsuranceEntity({ ...base, type: 'COMPULSORY' })).toThrow(
      '補償内容は任意保険のときだけ指定できます'
    )
    expect(
      () =>
        new InsuranceEntity({
          ...base,
          type: 'COMPULSORY',
          coverageNote: null,
        })
    ).not.toThrow()
  })
})
