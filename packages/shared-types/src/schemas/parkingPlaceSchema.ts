import { z } from 'zod'
import {
  LODGING_PARKING_LOCATIONS,
  type LodgingParkingLocation,
  PARKING_DISPLACEMENT_LIMITS,
  PARKING_FAIL_REASONS,
  PARKING_PAYMENT_TYPES,
  PARKING_PLACE_FLAG_REASONS,
  PARKING_PLACE_KINDS,
  PARKING_RESERVATIONS,
  PARKING_ROOMINESSES,
  PARKING_SEARCH_RADIUS,
  PARKING_SURFACES,
  type ParkingPlaceKind,
} from '../domain/parkingPlace'
import { requiredError } from './requiredError'

export const PARKING_PLACE_NAME_MAX = 100
export const PARKING_PLACE_ADDRESS_MAX = 200
export const PARKING_PLACE_FEE_NOTE_MAX = 100
export const PARKING_PLACE_CAPACITY_MAX = 10_000
export const PARKING_REPORT_COMMENT_MAX = 200
export const PARKING_FLAG_NOTE_MAX = 200

const optionalTextSchema = (label: string, max: number) =>
  z
    .string({ error: `${label}は文字列で指定してください` })
    .trim()
    .max(max, `${label}は${max}文字以内で指定してください`)
    .nullable()
    .optional()
    // 空文字は「未入力」として null にそろえる
    .transform((value) => (value ? value : null))

const optionalEnumSchema = <const T extends readonly [string, ...string[]]>(
  label: string,
  values: T
) =>
  z
    .enum(values, { error: `${label}が正しくありません` })
    .nullable()
    .optional()
    .transform((value) => value ?? null)

const optionalBooleanSchema = (label: string) =>
  z
    .boolean({ error: `${label}が正しくありません` })
    .nullable()
    .optional()
    .transform((value) => value ?? null)

/**
 * クエリの真偽値
 *
 * @remarks
 * `z.coerce.boolean()` は文字列の `"false"` も true にするため使わない。
 */
const queryBooleanSchema = (label: string) =>
  z
    .enum(['true', 'false'], {
      error: `${label}はtrueかfalseで指定してください`,
    })
    .optional()
    .transform((value) => value === 'true')

/** 空文字を 0 と解釈しないクエリの数値 */
const queryNumberSchema = (label: string) =>
  z
    .string({ error: requiredError(`${label}は必須です`) })
    .trim()
    .min(1, `${label}は必須です`)
    .transform(Number)
    .pipe(z.number({ error: `${label}は数値で指定してください` }))

/** 判定に使う愛車。渡さなければ判定しない */
const myUserBikeIdQuerySchema = z
  .string()
  .min(1, '愛車のIDが正しくありません')
  .optional()

/** 駐車場・宿泊施設の周辺検索のクエリ */
export const ParkingPlaceSearchQuerySchema = z.object({
  lat: queryNumberSchema('緯度').pipe(
    z
      .number()
      .min(-90, '緯度が正しくありません')
      .max(90, '緯度が正しくありません')
  ),
  lng: queryNumberSchema('経度').pipe(
    z
      .number()
      .min(-180, '経度が正しくありません')
      .max(180, '経度が正しくありません')
  ),
  radius: queryNumberSchema('検索半径')
    .pipe(
      z
        .number()
        .int('検索半径は整数で指定してください')
        .min(
          PARKING_SEARCH_RADIUS.MIN,
          `検索半径は${PARKING_SEARCH_RADIUS.MIN}m以上で指定してください`
        )
        .max(
          PARKING_SEARCH_RADIUS.MAX,
          `検索半径は${PARKING_SEARCH_RADIUS.MAX}m以下で指定してください`
        )
    )
    .default(PARKING_SEARCH_RADIUS.DEFAULT),
  kind: z
    .enum(PARKING_PLACE_KINDS, { error: '種類が正しくありません' })
    .optional(),
  myUserBikeId: myUserBikeIdQuerySchema,
  covered: queryBooleanSchema('屋根あり'),
  allDay: queryBooleanSchema('24時間'),
  groundLock: queryBooleanSchema('地球ロック'),
  noReservation: queryBooleanSchema('予約制を除く'),
  fitOnly: queryBooleanSchema('置ける場所のみ'),
})
export type ParkingPlaceSearchQuery = z.infer<
  typeof ParkingPlaceSearchQuerySchema
>

/** 駐車場・宿泊施設の詳細のクエリ */
export const ParkingPlaceDetailQuerySchema = z.object({
  myUserBikeId: myUserBikeIdQuerySchema,
})

/** 駐車の報告リクエスト */
export const ParkingReportCreateRequestSchema = z
  .object({
    /** 乗っていた愛車。愛車で訪れていないときは null（排気量での判定には使わない） */
    myUserBikeId: z
      .string()
      .min(1)
      .nullable()
      .optional()
      .transform((value) => value ?? null),
    couldPark: z.boolean({
      error: requiredError('置けたかどうかは必須です'),
    }),
    failReasons: z
      .array(
        z.enum(PARKING_FAIL_REASONS, {
          error: '置けなかった理由が正しくありません',
        })
      )
      .optional()
      .default([])
      .transform((values) => [...new Set(values)]),
    reservation: optionalEnumSchema('駐車の予約', PARKING_RESERVATIONS),
    displacementLimit: optionalEnumSchema(
      '排気量の上限',
      PARKING_DISPLACEMENT_LIMITS
    ),
    roominess: optionalEnumSchema('広さ', PARKING_ROOMINESSES),
    isCovered: optionalBooleanSchema('屋根'),
    surface: optionalEnumSchema('路面', PARKING_SURFACES),
    hasEntranceStep: optionalBooleanSchema('出入口の段差'),
    paymentType: optionalEnumSchema('精算方式', PARKING_PAYMENT_TYPES),
    canGroundLock: optionalBooleanSchema('地球ロック'),
    hasCamera: optionalBooleanSchema('防犯カメラ'),
    comment: optionalTextSchema('コメント', PARKING_REPORT_COMMENT_MAX),
    visitedOn: z.iso.date({
      error: requiredError(
        '訪問日は必須です',
        '訪問日は実在する日付をYYYY-MM-DD形式で指定してください'
      ),
    }),
  })
  .refine((data) => data.couldPark || data.failReasons.length > 0, {
    message: '置けなかった理由を1つ以上選んでください',
    path: ['failReasons'],
  })
  .refine((data) => !data.couldPark || data.failReasons.length === 0, {
    message: '置けなかった理由は、置けなかったときだけ指定できます',
    path: ['failReasons'],
  })
export type ParkingReportCreateRequest = z.infer<
  typeof ParkingReportCreateRequestSchema
>
export type ParkingReportCreateInput = z.input<
  typeof ParkingReportCreateRequestSchema
>

const parkingPlaceFields = {
  kind: z.enum(PARKING_PLACE_KINDS, {
    error: requiredError('種類は必須です', '種類が正しくありません'),
  }),
  name: z
    .string({ error: requiredError('名前は必須です') })
    .trim()
    .min(1, '名前は必須です')
    .max(
      PARKING_PLACE_NAME_MAX,
      `名前は${PARKING_PLACE_NAME_MAX}文字以内で指定してください`
    ),
  latitude: z
    .number({ error: requiredError('位置は必須です') })
    .min(-90, '緯度が正しくありません')
    .max(90, '緯度が正しくありません'),
  longitude: z
    .number({ error: requiredError('位置は必須です') })
    .min(-180, '経度が正しくありません')
    .max(180, '経度が正しくありません'),
  address: optionalTextSchema('住所', PARKING_PLACE_ADDRESS_MAX),
  isAllDay: optionalBooleanSchema('24時間'),
  feeNote: optionalTextSchema('料金', PARKING_PLACE_FEE_NOTE_MAX),
  capacity: z
    .number({ error: '台数は数値で指定してください' })
    .int('台数は整数で指定してください')
    .min(1, '台数は1以上で指定してください')
    .max(
      PARKING_PLACE_CAPACITY_MAX,
      `台数は${PARKING_PLACE_CAPACITY_MAX}以下で指定してください`
    )
    .nullable()
    .optional()
    .transform((value) => value ?? null),
  lodgingParkingLocation: optionalEnumSchema(
    '駐車場所',
    LODGING_PARKING_LOCATIONS
  ),
  reservation: optionalEnumSchema('駐車の予約', PARKING_RESERVATIONS),
}

const isLodgingLocationAllowed = (data: {
  kind: ParkingPlaceKind
  lodgingParkingLocation: LodgingParkingLocation | null
}): boolean => data.kind === 'LODGING' || data.lodgingParkingLocation === null

const LODGING_LOCATION_ISSUE = {
  message: '駐車場所は宿泊施設のときだけ指定できます',
  path: ['lodgingParkingLocation'],
}

/** 場所そのものの項目（管理画面の登録・編集・CSV取り込みで使う） */
export const ParkingPlaceFieldsSchema = z
  .object(parkingPlaceFields)
  .refine(isLodgingLocationAllowed, LODGING_LOCATION_ISSUE)
export type ParkingPlaceFields = z.infer<typeof ParkingPlaceFieldsSchema>

/** 駐車場・宿泊施設の登録リクエスト */
export const ParkingPlaceCreateRequestSchema = z
  .object({
    ...parkingPlaceFields,
    /** 近くに同じ種類の場所があっても登録するか */
    force: z.boolean().optional().default(false),
    /** 最初の報告（任意） */
    report: ParkingReportCreateRequestSchema.optional(),
  })
  .refine(isLodgingLocationAllowed, LODGING_LOCATION_ISSUE)
export type ParkingPlaceCreateRequest = z.infer<
  typeof ParkingPlaceCreateRequestSchema
>
export type ParkingPlaceCreateInput = z.input<
  typeof ParkingPlaceCreateRequestSchema
>

/** 場所への通報リクエスト */
export const ParkingPlaceFlagRequestSchema = z.object({
  reason: z.enum(PARKING_PLACE_FLAG_REASONS, {
    error: requiredError(
      '通報の理由は必須です',
      '通報の理由が正しくありません'
    ),
  }),
  note: optionalTextSchema('メモ', PARKING_FLAG_NOTE_MAX),
})
export type ParkingPlaceFlagRequest = z.infer<
  typeof ParkingPlaceFlagRequestSchema
>
