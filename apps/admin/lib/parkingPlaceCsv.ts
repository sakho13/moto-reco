import { ParkingPlaceFieldsSchema } from '@repo/shared-types'
import { UTF8_BOM } from '@/lib/csvImport'
import {
  LODGING_PARKING_LOCATION_LABELS,
  PARKING_PLACE_KIND_LABELS,
  PARKING_RESERVATION_LABELS,
} from '@/lib/parkingPlace'

/** 必須列 */
export const PARKING_PLACE_CSV_REQUIRED_COLUMNS = [
  'kind',
  'name',
  'latitude',
  'longitude',
] as const

/** 任意列 */
export const PARKING_PLACE_CSV_OPTIONAL_COLUMNS = [
  'address',
  'isAllDay',
  'reservation',
  'feeNote',
  'capacity',
  'lodgingParkingLocation',
  'allowNearby',
] as const

export const PARKING_PLACE_CSV_COLUMNS = [
  ...PARKING_PLACE_CSV_REQUIRED_COLUMNS,
  ...PARKING_PLACE_CSV_OPTIONAL_COLUMNS,
] as const
export type ParkingPlaceCsvColumn = (typeof PARKING_PLACE_CSV_COLUMNS)[number]

const BOOLEAN_VALUES: Record<string, boolean> = {
  true: true,
  '1': true,
  false: false,
  '0': false,
}

/** enum値か日本語の表示名を、enum値にする。どちらでもなければそのまま返す */
const toEnumValue = (labels: Record<string, string>, value: string) =>
  Object.entries(labels).find(
    ([key, label]) => key === value.toUpperCase() || label === value
  )?.[0] ?? value

/** 真偽値にする。読み取れなければそのまま返す */
const toBoolean = (value: string) =>
  BOOLEAN_VALUES[value.toLowerCase()] ?? value

const toNullable = <T>(value: string, convert: (value: string) => T) =>
  value === '' ? undefined : convert(value)

/**
 * CSVの1行を、場所の項目として検証する
 *
 * @remarks
 * 文字列を各項目の型に直してから、アプリの登録と同じルールで検証する。
 * 直せない値はそのまま渡し、検証でエラーにする。
 */
export function parseParkingPlaceCsvRow(
  record: Record<ParkingPlaceCsvColumn, string>
) {
  const value = (column: ParkingPlaceCsvColumn) => record[column].trim()
  return ParkingPlaceFieldsSchema.safeParse({
    kind: toNullable(value('kind'), (v) =>
      toEnumValue(PARKING_PLACE_KIND_LABELS, v)
    ),
    name: toNullable(value('name'), (v) => v),
    latitude: toNullable(value('latitude'), Number),
    longitude: toNullable(value('longitude'), Number),
    address: value('address'),
    isAllDay: toNullable(value('isAllDay'), toBoolean),
    reservation: toNullable(value('reservation'), (v) =>
      toEnumValue(PARKING_RESERVATION_LABELS, v)
    ),
    feeNote: value('feeNote'),
    capacity: toNullable(value('capacity'), Number),
    lodgingParkingLocation: toNullable(value('lodgingParkingLocation'), (v) =>
      toEnumValue(LODGING_PARKING_LOCATION_LABELS, v)
    ),
  })
}

/**
 * 近くに同じ種類の場所があっても登録するかを読み取る
 *
 * @returns 読み取れない値なら null
 */
export function parseAllowNearby(value: string): boolean | null {
  const trimmed = value.trim()
  if (trimmed === '') return false
  return BOOLEAN_VALUES[trimmed.toLowerCase()] ?? null
}

/**
 * CSV取り込みテンプレート（BOM付きUTF-8）の内容を生成する
 */
export function buildParkingPlaceCsvTemplate(): string {
  const rows = [
    PARKING_PLACE_CSV_COLUMNS,
    [
      '駐車場',
      'サンプル駐輪場',
      '35.681236',
      '139.767125',
      '東京都千代田区丸の内1丁目',
      'true',
      '不要',
      '1時間100円',
      '10',
      '',
      '',
    ],
    [
      '宿泊施設',
      'サンプルホテル',
      '34.702485',
      '135.495951',
      '',
      '',
      '必要',
      '宿泊者は無料',
      '5',
      '敷地内',
      '',
    ],
  ]
  return `${UTF8_BOM}${rows.map((row) => `${row.join(',')}\r\n`).join('')}`
}
