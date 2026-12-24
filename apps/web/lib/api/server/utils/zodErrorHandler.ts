import type { $ZodError } from 'zod/v4/core'
import { ApiV1Error } from '@repo/shared-domain'

/**
 * Zodバリデーションエラーの詳細情報型
 */
export type ZodValidationErrorDetail = {
  field: string
  message: string
}

/**
 * ZodErrorをApiV1Errorに変換する
 *
 * @param error - Zodバリデーションエラー
 * @returns ApiV1Error インスタンス
 *
 * @remarks
 * バリデーションエラーの詳細はdetailsフィールドに配列形式で格納される。
 * `@hono/zod-validator` が渡すのは `ZodError` の基底の `$ZodError` のため、その型で受け取る
 *
 * @example
 * ```typescript
 * try {
 *   schema.parse(data)
 * } catch (error) {
 *   if (error instanceof ZodError) {
 *     throw convertZodErrorToApiError(error)
 *   }
 * }
 * ```
 */
export function convertZodErrorToApiError(error: $ZodError): ApiV1Error {
  const details: ZodValidationErrorDetail[] = error.issues.map((issue) => ({
    field: issue.path.join('.'),
    message: issue.message,
  }))

  return new ApiV1Error(
    'VALIDATION_ERROR',
    'リクエストのバリデーションに失敗しました',
    details
  )
}
