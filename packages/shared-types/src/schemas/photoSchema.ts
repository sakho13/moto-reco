import { z } from 'zod'
import { requiredError } from './requiredError'

export const PHOTO_MAX_COUNT = 10

/** アップロード可能な1ファイルあたりの最大サイズ（20MB） */
export const PHOTO_MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024

export const ALLOWED_PHOTO_CONTENT_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const

export type AllowedPhotoContentType =
  (typeof ALLOWED_PHOTO_CONTENT_TYPES)[number]

const UploadFileItemSchema = z.object({
  contentType: z.enum(ALLOWED_PHOTO_CONTENT_TYPES, {
    error: requiredError(
      'コンテントタイプは必須です',
      '対応していないコンテントタイプです'
    ),
  }),
  fileName: z.string({
    error: requiredError(
      'ファイル名は必須です',
      'ファイル名は文字列で指定してください'
    ),
  }),
  fileSize: z
    .number({
      error: requiredError(
        'ファイルサイズは必須です',
        'ファイルサイズは数値で指定してください'
      ),
    })
    .int('ファイルサイズは整数で指定してください')
    .positive('ファイルサイズは1以上で指定してください')
    .max(
      PHOTO_MAX_FILE_SIZE_BYTES,
      `ファイルサイズは${PHOTO_MAX_FILE_SIZE_BYTES}バイト以内で指定してください`
    ),
})

/**
 * アップロードURL取得リクエストのバリデーションスキーマ
 * ファイルごとに contentType / fileName / fileSize を指定することで
 * 異なる形式を混在してアップロード可能
 */
export const PhotoUploadUrlRequestSchema = z.object({
  files: z
    .array(UploadFileItemSchema, {
      error: requiredError(
        'ファイル一覧は必須です',
        'ファイル一覧は配列で指定してください'
      ),
    })
    .min(1, '1件以上のファイルを指定してください')
    .max(PHOTO_MAX_COUNT, `${PHOTO_MAX_COUNT}件以内で指定してください`),
})

export type PhotoUploadUrlRequest = z.infer<typeof PhotoUploadUrlRequestSchema>

const PhotoItemSchema = z.object({
  photoPath: z
    .string({
      error: requiredError(
        '写真パスは必須です',
        '写真パスは文字列で指定してください'
      ),
    })
    .min(1, '写真パスは1文字以上で指定してください'),
  takenAt: z.coerce.date({
    error: '撮影日時は日付形式で指定してください',
  }),
  memo: z
    .string({ error: 'メモは文字列で指定してください' })
    .max(500, 'メモは500文字以内で指定してください')
    .nullable()
    .optional(),
})

/**
 * ツーリングへの写真追加リクエストのバリデーションスキーマ
 */
export const PhotoRegisterForTouringRequestSchema = z.object({
  photos: z
    .array(PhotoItemSchema)
    .max(PHOTO_MAX_COUNT, `写真は${PHOTO_MAX_COUNT}枚以内で指定してください`),
})

export type PhotoRegisterForTouringRequest = z.infer<
  typeof PhotoRegisterForTouringRequestSchema
>

/**
 * スポットへの写真追加リクエストのバリデーションスキーマ
 */
export const PhotoRegisterForSpotRequestSchema = z.object({
  photos: z
    .array(PhotoItemSchema)
    .max(PHOTO_MAX_COUNT, `写真は${PHOTO_MAX_COUNT}枚以内で指定してください`),
})

export type PhotoRegisterForSpotRequest = z.infer<
  typeof PhotoRegisterForSpotRequestSchema
>

/**
 * バイク本体への写真追加リクエストのバリデーションスキーマ
 * （ツーリング/スポットを介さない日常の1枚）
 */
export const PhotoRegisterForBikeRequestSchema = z.object({
  photos: z
    .array(PhotoItemSchema)
    .max(PHOTO_MAX_COUNT, `写真は${PHOTO_MAX_COUNT}枚以内で指定してください`),
})

export type PhotoRegisterForBikeRequest = z.infer<
  typeof PhotoRegisterForBikeRequestSchema
>

/**
 * 写真一覧取得（マイフォト・ギャラリー）のページネーションクエリスキーマ
 */
export const PhotoListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  'per-size': z.coerce.number().int().min(1).max(100).optional(),
})

export type PhotoListQuery = z.infer<typeof PhotoListQuerySchema>
