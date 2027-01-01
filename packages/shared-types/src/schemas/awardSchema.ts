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

/**
 * バッジの共有画像の形
 *
 * - wide: 横長（1200×630。X などのリンクの見た目）
 * - tall: 縦長（1080×1920。ストーリー）
 */
export const AWARD_SHARE_IMAGE_FORMATS = ['wide', 'tall'] as const

export type AwardShareImageFormat = (typeof AWARD_SHARE_IMAGE_FORMATS)[number]

/** 共有画像に名前を入れるか（"1" で入れる、"0" で入れない） */
const AwardShareImageFlagSchema = z.enum(['0', '1']).default('1')

/**
 * バッジの共有画像のクエリのバリデーションスキーマ
 */
export const AwardShareImageQuerySchema = z.object({
  format: z.enum(AWARD_SHARE_IMAGE_FORMATS).default('wide'),
  /** ライダーの名前を入れるか */
  rider: AwardShareImageFlagSchema,
  /** 愛車の名前を入れるか（愛車ごとのバッジのみ） */
  bike: AwardShareImageFlagSchema,
})

export type AwardShareImageQuery = z.infer<typeof AwardShareImageQuerySchema>
