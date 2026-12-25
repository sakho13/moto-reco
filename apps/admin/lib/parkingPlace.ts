import type {
  LodgingParkingLocation,
  ParkingFailReason,
  ParkingPlaceFlagReason,
  ParkingPlaceKind,
  ParkingReservation,
} from '@repo/shared-types'

/** 場所の状態 */
export const PARKING_PLACE_STATUSES = ['VISIBLE', 'HIDDEN', 'DELETED'] as const
export type ParkingPlaceStatus = (typeof PARKING_PLACE_STATUSES)[number]

/** 運営の判断。どちらも、未対応の通報を対応済みにする */
export const PARKING_PLACE_MODERATION_ACTIONS = ['PUBLISH', 'HIDE'] as const
export type ParkingPlaceModerationAction =
  (typeof PARKING_PLACE_MODERATION_ACTIONS)[number]

export const PARKING_PLACE_STATUS_LABELS: Record<
  ParkingPlaceStatus,
  { label: string; color: string }
> = {
  VISIBLE: { label: '公開中', color: 'green' },
  HIDDEN: { label: '非表示', color: 'orange' },
  DELETED: { label: '削除済み', color: 'default' },
}

export const PARKING_PLACE_KIND_LABELS: Record<ParkingPlaceKind, string> = {
  PARKING: '駐車場',
  LODGING: '宿泊施設',
}

export const PARKING_RESERVATION_LABELS: Record<ParkingReservation, string> = {
  NOT_REQUIRED: '不要',
  PARTIAL: '一部の枠だけ必要',
  REQUIRED: '必要',
}

export const LODGING_PARKING_LOCATION_LABELS: Record<
  LodgingParkingLocation,
  string
> = {
  ON_SITE: '敷地内',
  PARTNER: '提携駐車場',
  NEARBY_GUIDE: '近くを案内されるだけ',
}

export const PARKING_FLAG_REASON_LABELS: Record<
  ParkingPlaceFlagReason,
  string
> = {
  NOT_EXIST: '存在しない',
  PRIVATE_LAND: '私有地・無断駐車の場所',
  DUPLICATE: 'ほかの場所と重複',
  WRONG_LOCATION: '位置が違う',
  SPAM: 'いたずら',
  OTHER: 'その他',
}

export const PARKING_FAIL_REASON_LABELS: Record<ParkingFailReason, string> = {
  MOPED_ONLY: '原付のみ',
  SIZE_LIMIT: 'サイズ制限',
  TOO_NARROW: '狭くて入れない',
  FULL: '満車',
  RESERVATION_REQUIRED: '予約制だった',
  GATE_NOT_DETECTED: 'ゲートが反応しない',
  CLOSED: '営業時間外',
  NOT_ALLOWED: '二輪不可',
  OTHER: 'その他',
}

/** 表示名の一覧を、選択肢の形にする */
export const toOptions = <T extends string>(
  labels: Record<T, string>
): { value: T; label: string }[] =>
  (Object.entries(labels) as [T, string][]).map(([value, label]) => ({
    value,
    label,
  }))

export const getParkingPlaceStatus = (place: {
  isHidden: boolean
  deletedAt: Date | string | null
}): ParkingPlaceStatus => {
  if (place.deletedAt) return 'DELETED'
  return place.isHidden ? 'HIDDEN' : 'VISIBLE'
}

/**
 * 「緯度, 経度」の文字列を読み取る（Google マップの座標のコピーを貼り付けるため）
 */
export function parseCoordinates(
  text: string
): { latitude: number; longitude: number } | null {
  const matched = text
    .trim()
    .match(/^\(?(-?\d+(?:\.\d+)?)\s*[,、\s]\s*(-?\d+(?:\.\d+)?)\)?$/)
  if (!matched) return null
  const latitude = Number(matched[1])
  const longitude = Number(matched[2])
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null
  return { latitude, longitude }
}

export const buildGoogleMapsUrl = (place: {
  latitude: number
  longitude: number
}): string =>
  `https://www.google.com/maps/search/?api=1&query=${place.latitude},${place.longitude}`
