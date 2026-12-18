import { describe, expect, it } from 'vitest'
import {
  buildBikeRegisterRequest,
  buildBikeUpdateRequest,
  createEmptyBikeRegisterForm,
  formatPurchaseDate,
  isDisplacementEditable,
  sanitizeBikeNumericInput,
  toBikeEditFormValues,
  toPurchaseDatePickerValue,
  toPurchaseDateRequestValue,
  validateBikeEditForm,
  validateBikeRegisterForm,
  type BikeEditFormValues,
  type BikeRegisterFormValues,
} from './bikeForm'

const today = new Date(2026, 3, 10, 12, 0)

const filledRegisterForm = (
  overrides: Partial<BikeRegisterFormValues> = {}
): BikeRegisterFormValues => ({
  ...createEmptyBikeRegisterForm(),
  displacement: '400',
  nickname: 'ゼファー',
  totalMileage: '12345',
  ...overrides,
})

const editForm = (
  overrides: Partial<BikeEditFormValues> = {}
): BikeEditFormValues => ({
  nickname: 'ゼファー',
  purchaseDate: null,
  purchasePrice: '',
  purchaseMileage: '',
  etcType: null,
  totalMileage: '12345',
  displacement: '400',
  ...overrides,
})

describe('sanitizeBikeNumericInput', () => {
  it('数字以外を取り除く', () => {
    expect(sanitizeBikeNumericInput('totalMileage', '12,345km')).toBe('12345')
  })

  it('項目ごとの桁数に切り詰める', () => {
    expect(sanitizeBikeNumericInput('displacement', '123456')).toBe('1234')
    expect(sanitizeBikeNumericInput('purchasePrice', '12345678901')).toBe(
      '123456789'
    )
    expect(sanitizeBikeNumericInput('purchaseMileage', '123456789')).toBe(
      '1234567'
    )
    expect(sanitizeBikeNumericInput('totalMileage', '123456789')).toBe(
      '1234567'
    )
  })
})

describe('購入日の変換', () => {
  it('端末で選んだ日付をその日付の UTC 0時にする', () => {
    expect(
      toPurchaseDateRequestValue(new Date(2026, 3, 1, 15, 30)).toISOString()
    ).toBe('2026-04-01T00:00:00.000Z')
  })

  it('API の購入日をローカルのその日の0時にする', () => {
    const date = toPurchaseDatePickerValue('2026-04-01T00:00:00.000Z')
    expect(date?.getFullYear()).toBe(2026)
    expect(date?.getMonth()).toBe(3)
    expect(date?.getDate()).toBe(1)
    expect(date?.getHours()).toBe(0)
  })

  it('未設定の購入日は null にする', () => {
    expect(toPurchaseDatePickerValue('1970-01-01T00:00:00.000Z')).toBeNull()
    expect(toPurchaseDatePickerValue(null)).toBeNull()
  })

  it('yyyy/mm/dd で表示する', () => {
    expect(formatPurchaseDate('2026-04-01T00:00:00.000Z')).toBe('2026/04/01')
    expect(formatPurchaseDate('1970-01-01T00:00:00.000Z')).toBeNull()
    expect(formatPurchaseDate(null)).toBeNull()
  })
})

describe('validateBikeRegisterForm', () => {
  it('必須項目が空ならエラーを返す', () => {
    const result = validateBikeRegisterForm(
      createEmptyBikeRegisterForm(),
      today
    )
    expect(result).toEqual({
      ok: false,
      errors: {
        displacement: '排気量を入力してください',
        nickname: 'ニックネームを入力してください',
        totalMileage: '現在の走行距離を入力してください',
      },
    })
  })

  it('排気量が0ならエラーを返す', () => {
    const result = validateBikeRegisterForm(
      filledRegisterForm({ displacement: '0' }),
      today
    )
    expect(result).toEqual({
      ok: false,
      errors: { displacement: '排気量は1以上の値を入力してください' },
    })
  })

  it('ニックネームは trim して判定し、51文字以上ならエラーを返す', () => {
    expect(
      validateBikeRegisterForm(filledRegisterForm({ nickname: '   ' }), today)
    ).toMatchObject({
      ok: false,
      errors: { nickname: 'ニックネームを入力してください' },
    })
    expect(
      validateBikeRegisterForm(
        filledRegisterForm({ nickname: 'あ'.repeat(51) }),
        today
      )
    ).toMatchObject({
      ok: false,
      errors: { nickname: 'ニックネームは50文字以内で入力してください' },
    })
    expect(
      validateBikeRegisterForm(
        filledRegisterForm({ nickname: 'あ'.repeat(50) }),
        today
      ).ok
    ).toBe(true)
  })

  it('未来の購入日はエラー、今日までは通る', () => {
    expect(
      validateBikeRegisterForm(
        filledRegisterForm({ purchaseDate: new Date(2026, 3, 11) }),
        today
      )
    ).toEqual({
      ok: false,
      errors: { purchaseDate: '購入日は今日以前の日付を選んでください' },
    })
    expect(
      validateBikeRegisterForm(
        filledRegisterForm({ purchaseDate: new Date(2026, 3, 10, 23, 59) }),
        today
      ).ok
    ).toBe(true)
  })

  it('任意の数値が空なら null にする', () => {
    const result = validateBikeRegisterForm(filledRegisterForm(), today)
    expect(result).toEqual({
      ok: true,
      parsed: {
        displacement: 400,
        nickname: 'ゼファー',
        purchaseDate: null,
        purchasePrice: null,
        purchaseMileage: null,
        totalMileage: 12345,
      },
    })
  })
})

describe('buildBikeRegisterRequest', () => {
  const parsed = {
    displacement: 400,
    nickname: 'ゼファー',
    purchaseDate: new Date(2026, 3, 1, 15, 30),
    purchasePrice: 500000,
    purchaseMileage: 100,
    totalMileage: 12345,
  }

  it('車種を選ばない登録のリクエストにする', () => {
    const request = buildBikeRegisterRequest(parsed)
    expect(request.bikeId).toBeNull()
    expect(request.serialNumber).toBeNull()
    expect(request.displacement).toBe(400)
    expect(request.nickname).toBe('ゼファー')
    expect(request.purchaseDate?.toISOString()).toBe('2026-04-01T00:00:00.000Z')
    expect(request.purchasePrice).toBe(500000)
    expect(request.purchaseMileage).toBe(100)
    expect(request.totalMileage).toBe(12345)
    expect('etcType' in request).toBe(false)
  })

  it('ニックネームが空ならキーごと入れない', () => {
    const request = buildBikeRegisterRequest({
      ...parsed,
      nickname: '',
      purchaseDate: null,
    })
    expect('nickname' in request).toBe(false)
    expect(request.purchaseDate).toBeNull()
  })
})

describe('isDisplacementEditable', () => {
  it('車種を選ばずに登録した愛車だけ編集できる', () => {
    expect(isDisplacementEditable({ bikeId: null })).toBe(true)
    expect(isDisplacementEditable({ bikeId: 'bike-1' })).toBe(false)
  })
})

describe('toBikeEditFormValues', () => {
  it('保存済みの値を入力値にする', () => {
    const values = toBikeEditFormValues({
      nickname: null,
      purchaseDate: '2026-04-01T00:00:00.000Z',
      purchasePrice: 800000,
      purchaseMileage: 0,
      etcType: 'ETC2',
      totalMileage: 12345,
      displacement: 400,
    })
    expect(values.nickname).toBe('')
    expect(values.purchasePrice).toBe('800000')
    expect(values.purchaseMileage).toBe('0')
    expect(values.purchaseDate?.getDate()).toBe(1)
    expect(values.purchaseDate?.getMonth()).toBe(3)
    expect(values.etcType).toBe('ETC2')
    expect(values.totalMileage).toBe('12345')
    expect(values.displacement).toBe('400')
  })

  it('購入価格・購入時走行距離が未設定なら空にする', () => {
    const values = toBikeEditFormValues({
      nickname: 'ゼファー',
      purchaseDate: null,
      purchasePrice: null,
      purchaseMileage: null,
      etcType: null,
      totalMileage: 12345,
      displacement: 400,
    })
    expect(values.purchasePrice).toBe('')
    expect(values.purchaseMileage).toBe('')
  })
})

describe('validateBikeEditForm', () => {
  it('走行距離が空ならエラーを返す', () => {
    expect(
      validateBikeEditForm(editForm({ totalMileage: '' }), {
        isDisplacementEditable: false,
        today,
      })
    ).toEqual({
      ok: false,
      errors: { totalMileage: '現在の走行距離を入力してください' },
    })
  })

  it('排気量は編集できるときだけチェックする', () => {
    expect(
      validateBikeEditForm(editForm({ displacement: '' }), {
        isDisplacementEditable: true,
        today,
      })
    ).toEqual({
      ok: false,
      errors: { displacement: '排気量を入力してください' },
    })
    expect(
      validateBikeEditForm(editForm({ displacement: '0' }), {
        isDisplacementEditable: true,
        today,
      })
    ).toMatchObject({
      errors: { displacement: '排気量は1以上の値を入力してください' },
    })
    expect(
      validateBikeEditForm(editForm({ displacement: '' }), {
        isDisplacementEditable: false,
        today,
      }).ok
    ).toBe(true)
  })

  it('ニックネームは任意で、空なら null、51文字以上ならエラー', () => {
    const empty = validateBikeEditForm(editForm({ nickname: '  ' }), {
      isDisplacementEditable: false,
      today,
    })
    expect(empty.ok && empty.parsed.nickname).toBeNull()
    expect(
      validateBikeEditForm(editForm({ nickname: 'あ'.repeat(51) }), {
        isDisplacementEditable: false,
        today,
      })
    ).toMatchObject({
      errors: { nickname: 'ニックネームは50文字以内で入力してください' },
    })
  })

  it('購入価格・購入時走行距離は任意で、空なら null、入力があれば数値にする', () => {
    const empty = validateBikeEditForm(editForm(), {
      isDisplacementEditable: false,
      today,
    })
    expect(empty.ok && empty.parsed.purchasePrice).toBeNull()
    expect(empty.ok && empty.parsed.purchaseMileage).toBeNull()

    const filled = validateBikeEditForm(
      editForm({ purchasePrice: '800000', purchaseMileage: '0' }),
      { isDisplacementEditable: false, today }
    )
    expect(filled.ok && filled.parsed.purchasePrice).toBe(800000)
    expect(filled.ok && filled.parsed.purchaseMileage).toBe(0)
  })

  it('未来の購入日はエラーを返す', () => {
    expect(
      validateBikeEditForm(editForm({ purchaseDate: new Date(2026, 3, 11) }), {
        isDisplacementEditable: false,
        today,
      })
    ).toMatchObject({
      errors: { purchaseDate: '購入日は今日以前の日付を選んでください' },
    })
  })
})

describe('buildBikeUpdateRequest', () => {
  const parsed = {
    nickname: null,
    purchaseDate: new Date(2026, 3, 1, 15, 30),
    purchasePrice: 800000,
    purchaseMileage: 3000,
    etcType: null,
    totalMileage: 12345,
    displacement: 400,
  }

  it('ニックネームが空なら null、ETC 未設定なら null にする', () => {
    const request = buildBikeUpdateRequest(parsed, {
      isDisplacementEditable: true,
    })
    expect(request.nickname).toBeNull()
    expect(request.etcType).toBeNull()
    expect(request.purchaseDate?.toISOString()).toBe('2026-04-01T00:00:00.000Z')
    expect(request.totalMileage).toBe(12345)
    expect(request.displacement).toBe(400)
    expect(request.purchasePrice).toBe(800000)
    expect(request.purchaseMileage).toBe(3000)
  })

  it('購入価格・購入時走行距離が空なら null を送り、値を消せるようにする', () => {
    const request = buildBikeUpdateRequest(
      { ...parsed, purchasePrice: null, purchaseMileage: null },
      { isDisplacementEditable: false }
    )
    expect(request.purchasePrice).toBeNull()
    expect(request.purchaseMileage).toBeNull()
  })

  it('排気量を編集できないときは displacement を送らない', () => {
    const request = buildBikeUpdateRequest(
      { ...parsed, purchaseDate: null },
      { isDisplacementEditable: false }
    )
    expect('displacement' in request).toBe(false)
    expect(request.purchaseDate).toBeNull()
  })
})
