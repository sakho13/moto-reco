import { z } from 'zod'
import { requiredError } from './requiredError'

/**
 * 獲得演出を見たアワードを1回のリクエストで記録できる件数の上限
 *
 * @remarks
 * これより多いときは、呼び出し側で分けて送る。
 */
export const AWARD_SEEN_MAX_IDS = 100

/**
 * 獲得演出を見たアワードを記録するリクエストのバリデーションスキーマ
 */
export const AwardSeenRequestSchema = z.object({
  userAwardIds: z
    .array(z.string().min(1), {
      error: requiredError(
        'アワードIDは必須です',
        'アワードIDは配列で指定してください'
      ),
    })
    .min(1, 'アワードIDを1つ以上指定してください')
    .max(
      AWARD_SEEN_MAX_IDS,
      `アワードIDは${AWARD_SEEN_MAX_IDS}件以内で指定してください`
    ),
})

export type AwardSeenRequest = z.infer<typeof AwardSeenRequestSchema>

/**
 * アワード一覧のクエリのバリデーションスキーマ
 */
export const AwardBookQuerySchema = z.object({
  myBikeId: z.string().min(1).optional(),
})
