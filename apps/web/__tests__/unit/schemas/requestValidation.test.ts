import { Hono } from 'hono'
import { describe, expect, test } from 'vitest'
import type { z } from 'zod'
import { ApiV1Error } from '@repo/shared-domain'
import {
  FuelLogListQuerySchema,
  FuelLogRegisterRequestSchema,
  TouringStartEndRequestSchema,
  UserAuthProviderSwitchRequestSchema,
} from '@repo/shared-types'
import { zodValidateJson } from '@/lib/api/server/middlewares/zodValidation'

/** ミドルウェアを通したときに投げられる ApiV1Error を取り出す */
const validate = async (schema: z.ZodType, body: unknown) => {
  let thrown: unknown = null
  const app = new Hono()
  app.onError((error, c) => {
    thrown = error
    return c.json({}, 400)
  })
  app.post('/', zodValidateJson(schema), (c) => c.json({}))
  await app.request('/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return thrown
}

const validFuelLog = {
  refueledAt: '2026-04-01T00:00:00Z',
  mileage: 200,
  previousMileage: 100,
  amount: 10,
  totalPrice: 1800,
}

describe('リクエストのバリデーションエラー', () => {
  test('VALIDATION_ERROR と field / message の一覧に変換される', async () => {
    const error = await validate(FuelLogRegisterRequestSchema, {
      ...validFuelLog,
      mileage: undefined,
      amount: '10',
    })

    if (!(error instanceof ApiV1Error)) {
      throw new Error('ApiV1Error が投げられていない')
    }
    expect(error.toErrorResponse()).toEqual({
      status: 'error',
      errorCode: 'VALIDATION_ERROR',
      message: 'リクエストのバリデーションに失敗しました',
      details: [
        { field: 'mileage', message: '走行距離は必須です' },
        { field: 'amount', message: '給油量は数値で指定してください' },
      ],
    })
  })

  test.each([
    [{}, '切り替え先の認証方式は必須です'],
    [{ providerType: 1 }, '切り替え先の認証方式が不正です'],
    [{ providerType: 'UNKNOWN' }, '切り替え先の認証方式が不正です'],
  ])('選択肢の未指定と不正値でメッセージを出し分ける: %j', (body, message) => {
    const result = UserAuthProviderSwitchRequestSchema.safeParse(body)
    expect(result.error?.issues.map((issue) => issue.message)).toEqual([
      message,
    ])
  })

  test.each([undefined, 'abc'])(
    '日付が不正なら形式のエラーになる: %s',
    (refueledAt) => {
      const result = FuelLogRegisterRequestSchema.safeParse({
        ...validFuelLog,
        refueledAt,
      })
      expect(result.error?.issues.map((issue) => issue.message)).toEqual([
        '給油日時は日付形式で指定してください',
      ])
    }
  )

  test.each([{}, { action: 'pause' }])(
    'ツーリングの操作が不正なら指定できる値を伝える: %j',
    (body) => {
      const result = TouringStartEndRequestSchema.safeParse(body)
      expect(result.error?.issues).toMatchObject([
        { path: ['action'], message: '操作はstartまたはendで指定してください' },
      ])
    }
  )
})

test('一覧取得のクエリを省略すると既定値が入る', () => {
  expect(FuelLogListQuerySchema.parse({})).toEqual({
    page: 1,
    'per-size': 20,
    'sort-order': 'desc',
  })
})
