import type {
  ApiResponseUserBikeDetail,
  EtcDeviceType,
  UserBikeRegisterRequest,
  UserBikeUpdateRequest,
} from '@repo/shared-types'
import { isUnsetDate } from '@repo/shared-utils'

/** 数値を入力する項目 */
export type BikeNumericField =
  | 'displacement'
  | 'purchasePrice'
  | 'purchaseMileage'
  | 'totalMileage'

/** ニックネームの最大文字数（API の制約と同じ） */
export const BIKE_NICKNAME_MAX_LENGTH = 50

/** 数値項目の最大桁数 */
export const BIKE_NUMERIC_MAX_DIGITS: Record<BikeNumericField, number> = {
  displacement: 4,
  purchasePrice: 9,
  purchaseMileage: 7,
  totalMileage: 7,
}

/** 数字以外を取り除き、桁数を制限する */
export function sanitizeBikeNumericInput(
  field: BikeNumericField,
  value: string
): string {
  return value.replace(/\D/g, '').slice(0, BIKE_NUMERIC_MAX_DIGITS[field])
}

/** 数字だけの文字列を数値にする。空なら null */
function parseDigits(value: string): number | null {
  return value.trim() === '' ? null : Number(value)
}

/** 端末で選んだ日付（ローカル時刻）を、API に送る購入日（その日付の UTC 0時）にする */
export function toPurchaseDateRequestValue(date: Date): Date {
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
}

/** API の購入日を、日付選択の初期値（ローカル時刻のその日の0時）にする。未設定なら null */
export function toPurchaseDatePickerValue(
  purchaseDate: string | null
): Date | null {
  if (purchaseDate === null || isUnsetDate(purchaseDate)) return null
  const utc = new Date(purchaseDate)
  if (Number.isNaN(utc.getTime())) return null
  return new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate())
}

/** API の購入日を `yyyy/mm/dd` で表示する文字列にする。未設定なら null */
export function formatPurchaseDate(purchaseDate: string | null): string | null {
  if (purchaseDate === null || isUnsetDate(purchaseDate)) return null
  return purchaseDate.slice(0, 10).replace(/-/g, '/')
}

/** `date` が `today` より後の日付か（ローカル日付で比較） */
function isAfterToday(date: Date, today: Date): boolean {
  const toKey = (d: Date) =>
    d.getFullYear() * 10000 + d.getMonth() * 100 + d.getDate()
  return toKey(date) > toKey(today)
}

const PURCHASE_DATE_FUTURE_MESSAGE = '購入日は今日以前の日付を選んでください'
const DISPLACEMENT_REQUIRED_MESSAGE = '排気量を入力してください'
const DISPLACEMENT_MIN_MESSAGE = '排気量は1以上の値を入力してください'
const TOTAL_MILEAGE_REQUIRED_MESSAGE = '現在の走行距離を入力してください'
const NICKNAME_TOO_LONG_MESSAGE = `ニックネームは${BIKE_NICKNAME_MAX_LENGTH}文字以内で入力してください`

// ---- 登録 ----

/** 愛車の登録フォームの入力値（数値は入力途中の文字列のまま持つ） */
export type BikeRegisterFormValues = {
  displacement: string
  nickname: string
  purchaseDate: Date | null
  purchasePrice: string
  purchaseMileage: string
  totalMileage: string
}

/** 登録フォームの入力チェックの結果（項目ごとのエラー文言） */
export type BikeRegisterFormErrors = Partial<
  Record<
    | 'displacement'
    | 'nickname'
    | 'purchaseDate'
    | 'purchasePrice'
    | 'purchaseMileage'
    | 'totalMileage',
    string
  >
>

/** 入力チェックを通った登録フォームの値 */
export type ParsedBikeRegisterForm = {
  displacement: number
  nickname: string
  purchaseDate: Date | null
  purchasePrice: number | null
  purchaseMileage: number | null
  totalMileage: number
}

/** 登録フォームの初期値 */
export function createEmptyBikeRegisterForm(): BikeRegisterFormValues {
  return {
    displacement: '',
    nickname: '',
    purchaseDate: null,
    purchasePrice: '',
    purchaseMileage: '',
    totalMileage: '',
  }
}

/**
 * 登録フォームの入力をチェックする
 *
 * @returns エラーがあれば `errors`、無ければ数値に変換した `parsed`
 */
export function validateBikeRegisterForm(
  values: BikeRegisterFormValues,
  today: Date = new Date()
):
  | { ok: true; parsed: ParsedBikeRegisterForm }
  | { ok: false; errors: BikeRegisterFormErrors } {
  const errors: BikeRegisterFormErrors = {}
  const displacement = parseDigits(values.displacement)
  const totalMileage = parseDigits(values.totalMileage)
  const nickname = values.nickname.trim()

  if (displacement === null) {
    errors.displacement = DISPLACEMENT_REQUIRED_MESSAGE
  } else if (displacement < 1) {
    errors.displacement = DISPLACEMENT_MIN_MESSAGE
  }
  if (nickname.length === 0) {
    errors.nickname = 'ニックネームを入力してください'
  } else if (nickname.length > BIKE_NICKNAME_MAX_LENGTH) {
    errors.nickname = NICKNAME_TOO_LONG_MESSAGE
  }
  if (
    values.purchaseDate !== null &&
    isAfterToday(values.purchaseDate, today)
  ) {
    errors.purchaseDate = PURCHASE_DATE_FUTURE_MESSAGE
  }
  if (totalMileage === null) {
    errors.totalMileage = TOTAL_MILEAGE_REQUIRED_MESSAGE
  }

  if (
    displacement === null ||
    totalMileage === null ||
    Object.keys(errors).length > 0
  ) {
    return { ok: false, errors }
  }

  return {
    ok: true,
    parsed: {
      displacement,
      nickname,
      purchaseDate: values.purchaseDate,
      purchasePrice: parseDigits(values.purchasePrice),
      purchaseMileage: parseDigits(values.purchaseMileage),
      totalMileage,
    },
  }
}

/**
 * 愛車の登録リクエストを組み立てる
 *
 * @remarks
 * 車種は選ばない登録（`bikeId` と `serialNumber` は null）。`nickname` は
 * API が null を受け付けないため、空ならキーごと送らない。
 */
export function buildBikeRegisterRequest(
  parsed: ParsedBikeRegisterForm
): UserBikeRegisterRequest {
  return {
    bikeId: null,
    serialNumber: null,
    displacement: parsed.displacement,
    ...(parsed.nickname !== '' ? { nickname: parsed.nickname } : {}),
    purchaseDate:
      parsed.purchaseDate === null
        ? null
        : toPurchaseDateRequestValue(parsed.purchaseDate),
    purchasePrice: parsed.purchasePrice,
    purchaseMileage: parsed.purchaseMileage,
    totalMileage: parsed.totalMileage,
  }
}

// ---- 編集 ----

/** 愛車の編集フォームの入力値（数値は入力途中の文字列のまま持つ） */
export type BikeEditFormValues = {
  nickname: string
  purchaseDate: Date | null
  purchasePrice: string
  purchaseMileage: string
  etcType: EtcDeviceType | null
  totalMileage: string
  displacement: string
}

/** 編集フォームの入力チェックの結果（項目ごとのエラー文言） */
export type BikeEditFormErrors = Partial<
  Record<
    | 'nickname'
    | 'purchaseDate'
    | 'purchasePrice'
    | 'purchaseMileage'
    | 'totalMileage'
    | 'displacement',
    string
  >
>

/** 入力チェックを通った編集フォームの値 */
export type ParsedBikeEditForm = {
  nickname: string | null
  purchaseDate: Date | null
  purchasePrice: number | null
  purchaseMileage: number | null
  etcType: EtcDeviceType | null
  totalMileage: number
  displacement: number
}

/** 排気量を編集できる愛車か（車種を選ばずに登録した愛車だけ） */
export function isDisplacementEditable(
  detail: Pick<ApiResponseUserBikeDetail, 'bikeId'>
): boolean {
  return detail.bikeId === null
}

/** 保存済みの愛車を、編集フォームの初期値にする */
export function toBikeEditFormValues(
  detail: Pick<
    ApiResponseUserBikeDetail,
    | 'nickname'
    | 'purchaseDate'
    | 'purchasePrice'
    | 'purchaseMileage'
    | 'etcType'
    | 'totalMileage'
    | 'displacement'
  >
): BikeEditFormValues {
  return {
    nickname: detail.nickname ?? '',
    purchaseDate: toPurchaseDatePickerValue(detail.purchaseDate),
    purchasePrice:
      detail.purchasePrice === null ? '' : String(detail.purchasePrice),
    purchaseMileage:
      detail.purchaseMileage === null ? '' : String(detail.purchaseMileage),
    etcType: detail.etcType,
    totalMileage: String(detail.totalMileage),
    displacement: String(detail.displacement),
  }
}

/**
 * 編集フォームの入力をチェックする
 *
 * @remarks
 * 排気量は `isDisplacementEditable` が true のときだけチェックする。
 * false のときの `parsed.displacement` は入力値をそのまま数値にしたもの。
 */
export function validateBikeEditForm(
  values: BikeEditFormValues,
  options: { isDisplacementEditable: boolean; today?: Date }
):
  | { ok: true; parsed: ParsedBikeEditForm }
  | { ok: false; errors: BikeEditFormErrors } {
  const { today = new Date() } = options
  const errors: BikeEditFormErrors = {}
  const totalMileage = parseDigits(values.totalMileage)
  const displacement = Number(values.displacement)
  const nickname = values.nickname.trim()

  if (nickname.length > BIKE_NICKNAME_MAX_LENGTH) {
    errors.nickname = NICKNAME_TOO_LONG_MESSAGE
  }
  if (
    values.purchaseDate !== null &&
    isAfterToday(values.purchaseDate, today)
  ) {
    errors.purchaseDate = PURCHASE_DATE_FUTURE_MESSAGE
  }
  if (totalMileage === null) {
    errors.totalMileage = TOTAL_MILEAGE_REQUIRED_MESSAGE
  }
  if (options.isDisplacementEditable) {
    if (values.displacement.trim() === '') {
      errors.displacement = DISPLACEMENT_REQUIRED_MESSAGE
    } else if (!(displacement >= 1)) {
      errors.displacement = DISPLACEMENT_MIN_MESSAGE
    }
  }

  if (totalMileage === null || Object.keys(errors).length > 0) {
    return { ok: false, errors }
  }

  return {
    ok: true,
    parsed: {
      nickname: nickname.length > 0 ? nickname : null,
      purchaseDate: values.purchaseDate,
      purchasePrice: parseDigits(values.purchasePrice),
      purchaseMileage: parseDigits(values.purchaseMileage),
      etcType: values.etcType,
      totalMileage,
      displacement,
    },
  }
}

/**
 * 愛車の更新リクエストを組み立てる
 *
 * @remarks
 * `displacement` は登録済みモデルの愛車に送ると API がエラーにするため、
 * 排気量を編集できるときだけ含める。購入価格・購入時走行距離は空なら null を
 * 送り、保存済みの値を消せるようにする。
 */
export function buildBikeUpdateRequest(
  parsed: ParsedBikeEditForm,
  options: { isDisplacementEditable: boolean }
): UserBikeUpdateRequest {
  return {
    nickname: parsed.nickname,
    purchaseDate:
      parsed.purchaseDate === null
        ? null
        : toPurchaseDateRequestValue(parsed.purchaseDate),
    purchasePrice: parsed.purchasePrice,
    purchaseMileage: parsed.purchaseMileage,
    etcType: parsed.etcType,
    totalMileage: parsed.totalMileage,
    ...(options.isDisplacementEditable
      ? { displacement: parsed.displacement }
      : {}),
  }
}
