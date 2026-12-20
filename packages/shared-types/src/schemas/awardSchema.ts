import { z } from 'zod'

/**
 * 獲得演出を見たアワードを記録するリクエストのバリデーションスキーマ
 */
export const AwardSeenRequestSchema = z.object({
  userAwardIds: z
    .array(z.string().min(1), {
      required_error: 'アワードIDは必須です',
      invalid_type_error: 'アワードIDは配列で指定してください',
    })
    .min(1, 'アワードIDを1つ以上指定してください')
    .max(100, 'アワードIDは100件以内で指定してください'),
})

export type AwardSeenRequest = z.infer<typeof AwardSeenRequestSchema>

/**
 * アワード一覧のクエリのバリデーションスキーマ
 */
export const AwardBookQuerySchema = z.object({
  myBikeId: z.string().min(1).optional(),
})
