import { z } from 'zod'
import { INSURANCE_TYPES } from '../domain/insurance'
import { requiredError } from './requiredError'

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/

/**
 * `YYYY-MM-DD` が暦の上で存在する日付かを返す（2月30日などを弾く）
 */
const isValidDateOnly = (value: string): boolean => {
  const date = new Date(`${value}T00:00:00Z`)
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  )
}

const dateOnlySchema = (label: string) =>
  z
    .string({
      error: requiredError(
        `${label}は必須です`,
        `${label}は文字列で指定してください`
      ),
    })
    .regex(DATE_ONLY_PATTERN, `${label}はYYYY-MM-DD形式で指定してください`)
    .refine(isValidDateOnly, `${label}に存在しない日付が指定されています`)

const optionalTextSchema = (label: string, max: number) =>
  z
    .string({ error: `${label}は文字列で指定してください` })
    .trim()
    .max(max, `${label}は${max}文字以内で指定してください`)
    .nullable()
    .optional()
    // 空文字は「未入力」として null にそろえる
    .transform((value) => (value ? value : null))

/** 保険料の上限（円） */
export const INSURANCE_PREMIUM_MAX = 1_000_000

/**
 * 保険の登録・更新リクエストのバリデーションスキーマ
 *
 * @remarks
 * 更新（PUT）は全項目の置き換え。必須は種別・開始日・満了日だけ。
 * 補償内容は任意保険のときだけ指定できる。
 */
export const InsuranceUpsertRequestSchema = z
  .object({
    type: z.enum(INSURANCE_TYPES, {
      error: requiredError(
        '保険の種別は必須です',
        '保険の種別が正しくありません'
      ),
    }),
    startDate: dateOnlySchema('開始日'),
    endDate: dateOnlySchema('満了日'),
    insurerName: optionalTextSchema('保険会社名', 100),
    policyNumber: optionalTextSchema('証明書番号・証券番号', 50),
    premium: z
      .number({ error: '保険料は数値で指定してください' })
      .int('保険料は整数で指定してください')
      .nonnegative('保険料は0以上で指定してください')
      .max(
        INSURANCE_PREMIUM_MAX,
        `保険料は${INSURANCE_PREMIUM_MAX.toLocaleString()}円以下で指定してください`
      )
      .nullable()
      .optional()
      .transform((value) => value ?? null),
    coverageNote: optionalTextSchema('補償内容', 500),
    memo: optionalTextSchema('メモ', 500),
  })
  .refine((data) => data.startDate <= data.endDate, {
    message: '満了日は開始日以降の日付を指定してください',
    path: ['endDate'],
  })
  .refine((data) => data.type === 'VOLUNTARY' || data.coverageNote === null, {
    message: '補償内容は任意保険のときだけ指定できます',
    path: ['coverageNote'],
  })

export type InsuranceUpsertRequest = z.infer<
  typeof InsuranceUpsertRequestSchema
>

/**
 * 保険一覧取得のクエリ
 */
export const InsuranceListQuerySchema = z.object({
  type: z
    .enum(INSURANCE_TYPES, {
      error: '保険の種別が正しくありません',
    })
    .optional(),
})

/**
 * 保険IDのパスパラメーター
 */
export const InsuranceIdParamSchema = z.object({
  insuranceId: z
    .string({ error: requiredError('保険IDは必須です') })
    .min(1, '保険IDは必須です'),
})
