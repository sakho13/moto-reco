import { describe, expect, test } from 'vitest'
import { InsuranceUpsertRequestSchema } from '@repo/shared-types'

const valid = {
  type: 'COMPULSORY',
  startDate: '2026-04-01',
  endDate: '2028-04-01',
}

describe('InsuranceUpsertRequestSchema', () => {
  test('必須項目だけで通り、任意項目は null にそろう', () => {
    const result = InsuranceUpsertRequestSchema.safeParse(valid)
    expect(result.success).toBe(true)
    expect(result.data).toEqual({
      ...valid,
      insurerName: null,
      policyNumber: null,
      premium: null,
      coverageNote: null,
      memo: null,
    })
  })

  test('空文字・空白だけの文字列は null にそろう', () => {
    const result = InsuranceUpsertRequestSchema.safeParse({
      ...valid,
      insurerName: '  ',
      memo: '',
    })
    expect(result.data?.insurerName).toBeNull()
    expect(result.data?.memo).toBeNull()
  })

  test('前後の空白は取り除く', () => {
    const result = InsuranceUpsertRequestSchema.safeParse({
      ...valid,
      insurerName: ' テスト損保 ',
    })
    expect(result.data?.insurerName).toBe('テスト損保')
  })

  test('満了日が開始日より前ならエラー', () => {
    const result = InsuranceUpsertRequestSchema.safeParse({
      ...valid,
      endDate: '2026-03-31',
    })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.message).toBe(
      '満了日は開始日以降の日付を指定してください'
    )
  })

  test('存在しない日付はエラー', () => {
    const result = InsuranceUpsertRequestSchema.safeParse({
      ...valid,
      endDate: '2027-02-30',
    })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.message).toBe(
      '満了日に存在しない日付が指定されています'
    )
  })

  test('日時の文字列（YYYY-MM-DD 以外）はエラー', () => {
    const result = InsuranceUpsertRequestSchema.safeParse({
      ...valid,
      startDate: '2026-04-01T00:00:00Z',
    })
    expect(result.success).toBe(false)
  })

  test('自賠責保険に補償内容を指定するとエラー', () => {
    const result = InsuranceUpsertRequestSchema.safeParse({
      ...valid,
      coverageNote: '対人無制限',
    })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.message).toBe(
      '補償内容は任意保険のときだけ指定できます'
    )
  })

  test('任意保険なら補償内容を指定できる', () => {
    const result = InsuranceUpsertRequestSchema.safeParse({
      ...valid,
      type: 'VOLUNTARY',
      coverageNote: '対人無制限',
    })
    expect(result.success).toBe(true)
  })

  test('保険料は0〜1,000,000の整数', () => {
    expect(
      InsuranceUpsertRequestSchema.safeParse({ ...valid, premium: 0 }).success
    ).toBe(true)
    expect(
      InsuranceUpsertRequestSchema.safeParse({ ...valid, premium: 1_000_001 })
        .success
    ).toBe(false)
    expect(
      InsuranceUpsertRequestSchema.safeParse({ ...valid, premium: 100.5 })
        .success
    ).toBe(false)
  })

  test('種別が不正ならエラー', () => {
    expect(
      InsuranceUpsertRequestSchema.safeParse({ ...valid, type: 'OTHER' })
        .success
    ).toBe(false)
  })
})
