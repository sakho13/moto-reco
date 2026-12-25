/**
 * 場所の種類
 *
 * - PARKING: 駐車場
 * - LODGING: 宿泊施設
 */
export const PARKING_PLACE_KINDS = ['PARKING', 'LODGING'] as const
export type ParkingPlaceKind = (typeof PARKING_PLACE_KINDS)[number]

/** 宿泊施設の駐車場所 */
export const LODGING_PARKING_LOCATIONS = [
  'ON_SITE',
  'PARTNER',
  'NEARBY_GUIDE',
] as const
export type LodgingParkingLocation = (typeof LODGING_PARKING_LOCATIONS)[number]

/** 置けなかった理由 */
export const PARKING_FAIL_REASONS = [
  'MOPED_ONLY',
  'SIZE_LIMIT',
  'TOO_NARROW',
  'FULL',
  'RESERVATION_REQUIRED',
  'GATE_NOT_DETECTED',
  'CLOSED',
  'NOT_ALLOWED',
  'OTHER',
] as const
export type ParkingFailReason = (typeof PARKING_FAIL_REASONS)[number]

/** 排気量の上限 */
export const PARKING_DISPLACEMENT_LIMITS = [
  'MOPED_ONLY',
  'UP_TO_125',
  'UP_TO_250',
  'NO_LIMIT',
] as const
export type ParkingDisplacementLimit =
  (typeof PARKING_DISPLACEMENT_LIMITS)[number]

/**
 * 駐車の予約
 *
 * - NOT_REQUIRED: 不要
 * - PARTIAL: 一部の枠だけ必要
 * - REQUIRED: 必要。現地で空いて見えても、予約がないと停められない
 */
export const PARKING_RESERVATIONS = [
  'NOT_REQUIRED',
  'PARTIAL',
  'REQUIRED',
] as const
export type ParkingReservation = (typeof PARKING_RESERVATIONS)[number]

/** 広さ */
export const PARKING_ROOMINESSES = ['ROOMY', 'TIGHT', 'PUSH_ONLY'] as const
export type ParkingRoominess = (typeof PARKING_ROOMINESSES)[number]

/** 路面 */
export const PARKING_SURFACES = ['PAVED', 'GRAVEL', 'DIRT'] as const
export type ParkingSurface = (typeof PARKING_SURFACES)[number]

/** 精算方式 */
export const PARKING_PAYMENT_TYPES = [
  'FREE',
  'GATE',
  'LOCK_PLATE',
  'PAY_BOX',
  'ATTENDANT',
  'OTHER',
] as const
export type ParkingPaymentType = (typeof PARKING_PAYMENT_TYPES)[number]

/** 通報の理由 */
export const PARKING_PLACE_FLAG_REASONS = [
  'NOT_EXIST',
  'PRIVATE_LAND',
  'DUPLICATE',
  'WRONG_LOCATION',
  'SPAM',
  'OTHER',
] as const
export type ParkingPlaceFlagReason = (typeof PARKING_PLACE_FLAG_REASONS)[number]

/**
 * 愛車を置けるかどうかの判定
 *
 * - PARKED: 同じかそれより大きい排気量で置けた実績がある
 * - LIKELY: 排気量の上限の範囲内だが、実績はない
 * - NOT_FIT: 置けなかった報告がある、または排気量の上限を超える
 * - UNKNOWN: 判定できる情報がない
 */
export const PARKING_FITS = ['PARKED', 'LIKELY', 'NOT_FIT', 'UNKNOWN'] as const
export type ParkingFit = (typeof PARKING_FITS)[number]

/**
 * 排気量の区分
 *
 * @remarks
 * 他人の報告は正確な排気量を出さず、この区分で見せる（車種から投稿者を推測されないため）。
 */
export const DISPLACEMENT_CLASSES = [
  'UP_TO_50',
  'UP_TO_125',
  'UP_TO_250',
  'UP_TO_400',
  'OVER_400',
] as const
export type DisplacementClass = (typeof DISPLACEMENT_CLASSES)[number]

/** 判定の理由 */
export type ParkingFitReason =
  | { code: 'PARKED_REPORT'; displacementClass: DisplacementClass }
  | {
      code: 'FAILED_REPORT'
      failReason: ParkingFailReason
      displacementClass: DisplacementClass | null
    }
  | { code: 'WITHIN_LIMIT'; displacementLimit: ParkingDisplacementLimit }
  | { code: 'OVER_LIMIT'; displacementLimit: ParkingDisplacementLimit }
  | { code: 'NO_INFORMATION' }

/** 報告で答える、場所の条件（未回答は null） */
export type ParkingConditions = {
  reservation: ParkingReservation | null
  displacementLimit: ParkingDisplacementLimit | null
  roominess: ParkingRoominess | null
  isCovered: boolean | null
  surface: ParkingSurface | null
  hasEntranceStep: boolean | null
  paymentType: ParkingPaymentType | null
  canGroundLock: boolean | null
  hasCamera: boolean | null
}

export type ParkingPlaceId = string & { readonly __brand: unique symbol }
export const createParkingPlaceId = (id: string): ParkingPlaceId =>
  id as ParkingPlaceId

export type ParkingPlaceReportId = string & { readonly __brand: unique symbol }
export const createParkingPlaceReportId = (id: string): ParkingPlaceReportId =>
  id as ParkingPlaceReportId

/** 検索半径（メートル） */
export const PARKING_SEARCH_RADIUS = {
  DEFAULT: 3_000,
  MIN: 100,
  MAX: 20_000,
} as const

/** 報告から決めた条件の値と、その値を答えた人数・回答した人数 */
export type ParkingConditionTally<T> = {
  value: T
  agreedCount: number
  answeredCount: number
}

export type ParkingConditionTallies = {
  [K in keyof ParkingConditions]: ParkingConditionTally<
    NonNullable<ParkingConditions[K]>
  > | null
}

// API型定義

/** 報告のまとめ（訪問日は年月までにして返す） */
export type ApiResponseParkingReportSummary = {
  /** 集計に使った報告の人数 */
  reporterCount: number
  /** 最後に確認された年月（YYYY-MM）。報告がなければ null */
  lastReportedMonth: string | null
  /** 最後の確認が1年以上前か */
  isStale: boolean
}

export type ApiResponseParkingPlaceListItem = {
  placeId: string
  kind: ParkingPlaceKind
  name: string
  latitude: number
  longitude: number
  /** 検索の中心からの距離（メートル） */
  distanceMeters: number
  /** 愛車を渡さなかった、または愛車の排気量が未登録のときは null */
  fit: ParkingFit | null
  isAllDay: boolean | null
  isCovered: boolean | null
  canGroundLock: boolean | null
  lodgingParkingLocation: LodgingParkingLocation | null
  /** 駐車の予約。報告があれば最も新しい回答、なければ登録時の値 */
  reservation: ParkingReservation | null
  summary: ApiResponseParkingReportSummary
}

export type ApiResponseParkingPlaceSearch = {
  places: ApiResponseParkingPlaceListItem[]
  /** `fitOnly` で除いた「置けない」場所の件数 */
  excludedNotFitCount: number
}

export type ApiResponseParkingReportItem = {
  reportId: string
  couldPark: boolean
  failReasons: ParkingFailReason[]
  displacementClass: DisplacementClass | null
  comment: string | null
  /** 訪問した年月（YYYY-MM） */
  visitedMonth: string
  /** 訪問日（YYYY-MM-DD）。自分の報告のときだけ返す */
  visitedOn: string | null
  isMine: boolean
}

export type ApiResponseParkingPlaceDetail = {
  placeId: string
  kind: ParkingPlaceKind
  name: string
  address: string | null
  latitude: number
  longitude: number
  isAllDay: boolean | null
  feeNote: string | null
  capacity: number | null
  lodgingParkingLocation: LodgingParkingLocation | null
  /** 駐車の予約。報告があれば最も新しい回答、なければ登録時の値 */
  reservation: ParkingReservation | null
  /** 愛車を渡さなかった、または愛車の排気量が未登録のときは null */
  fit: ParkingFit | null
  fitReason: ParkingFitReason | null
  summary: ApiResponseParkingReportSummary
  conditions: ParkingConditionTallies
  /** 新しい順に最大20件 */
  reports: ApiResponseParkingReportItem[]
  /** 自分が通報済みか */
  isFlaggedByMe: boolean
}

export type ApiResponseParkingPlaceCreate = { placeId: string }
export type ApiResponseParkingReportCreate = { reportId: string }

/** 新規登録で近くに同じ種類の場所があったとき（409）の `details` */
export type ParkingPlaceDuplicateDetails = {
  candidates: { placeId: string; name: string; distanceMeters: number }[]
}
