import type {
  DisplacementClass,
  LodgingParkingLocation,
  ParkingConditions,
  ParkingDisplacementLimit,
  ParkingFailReason,
  ParkingFit,
  ParkingFitReason,
  ParkingPaymentType,
  ParkingPlaceFlagReason,
  ParkingPlaceKind,
  ParkingReservation,
  ParkingRoominess,
  ParkingSurface,
} from '@repo/shared-types'

export const KIND_LABELS: Record<ParkingPlaceKind, string> = {
  PARKING: '駐車場',
  LODGING: '宿泊施設',
}

export const FIT_LABELS: Record<ParkingFit, string> = {
  PARKED: '置けた実績あり',
  LIKELY: 'たぶん置ける',
  NOT_FIT: '置けない',
  UNKNOWN: '情報なし',
}

export const FAIL_REASON_LABELS: Record<ParkingFailReason, string> = {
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

export const FLAG_REASON_LABELS: Record<ParkingPlaceFlagReason, string> = {
  NOT_EXIST: '存在しない',
  PRIVATE_LAND: '私有地・無断駐車の場所',
  DUPLICATE: 'ほかの場所と重複',
  WRONG_LOCATION: '位置が違う',
  SPAM: 'いたずら',
  OTHER: 'その他',
}

export const LODGING_LOCATION_LABELS: Record<LodgingParkingLocation, string> = {
  ON_SITE: '敷地内',
  PARTNER: '提携駐車場',
  NEARBY_GUIDE: '近くを案内されるだけ',
}

const RESERVATION_LABELS: Record<ParkingReservation, string> = {
  NOT_REQUIRED: '不要',
  PARTIAL: '一部の枠だけ必要',
  REQUIRED: '必要',
}

/** 予約が必要な場所で出す注意 */
export const RESERVATION_NOTICES: Record<
  Exclude<ParkingReservation, 'NOT_REQUIRED'>,
  { label: string; description: string }
> = {
  REQUIRED: {
    label: '予約制',
    description:
      '現地で空いて見えても、予約で埋まっていて停められないことがあります。向かう前に、予約サイトなどで空きを確認してください。',
  },
  PARTIAL: {
    label: '一部予約制',
    description:
      '空いて見える枠が、予約済みのことがあります。停める前に、予約のいらない枠かどうかを現地の案内で確認してください。',
  },
}

const DISPLACEMENT_LIMIT_LABELS: Record<ParkingDisplacementLimit, string> = {
  MOPED_ONLY: '原付のみ',
  UP_TO_125: '125ccまで',
  UP_TO_250: '250ccまで',
  NO_LIMIT: '制限なし',
}

const ROOMINESS_LABELS: Record<ParkingRoominess, string> = {
  ROOMY: '切り返せる',
  TIGHT: 'ギリギリ',
  PUSH_ONLY: '押して出す',
}

const SURFACE_LABELS: Record<ParkingSurface, string> = {
  PAVED: '舗装',
  GRAVEL: '砂利',
  DIRT: '土',
}

const PAYMENT_TYPE_LABELS: Record<ParkingPaymentType, string> = {
  FREE: '無料',
  GATE: 'ゲート式',
  LOCK_PLATE: 'ロック板',
  PAY_BOX: '料金箱',
  ATTENDANT: '係員',
  OTHER: 'その他',
}

export type ParkingOption<T> = { value: T; label: string }

const toOptions = <T extends string>(
  labels: Record<T, string>
): ParkingOption<T>[] =>
  (Object.entries(labels) as [T, string][]).map(([value, label]) => ({
    value,
    label,
  }))

const toBooleanOptions = (
  yes: string,
  no: string
): ParkingOption<boolean>[] => [
  { value: true, label: yes },
  { value: false, label: no },
]

type ConditionDefinition<K extends keyof ParkingConditions> = {
  label: string
  options: ParkingOption<NonNullable<ParkingConditions[K]>>[]
}

/** 報告で答える条件の、表示名と選択肢 */
export const CONDITION_DEFINITIONS: {
  [K in keyof ParkingConditions]: ConditionDefinition<K>
} = {
  reservation: { label: '駐車の予約', options: toOptions(RESERVATION_LABELS) },
  displacementLimit: {
    label: '排気量の上限',
    options: toOptions(DISPLACEMENT_LIMIT_LABELS),
  },
  roominess: { label: '広さ', options: toOptions(ROOMINESS_LABELS) },
  isCovered: {
    label: '屋根',
    options: toBooleanOptions('屋根あり', '屋根なし'),
  },
  surface: { label: '路面', options: toOptions(SURFACE_LABELS) },
  hasEntranceStep: {
    label: '出入口の段差',
    options: toBooleanOptions('段差・急坂あり', '段差なし'),
  },
  paymentType: { label: '精算方式', options: toOptions(PAYMENT_TYPE_LABELS) },
  canGroundLock: {
    label: '地球ロック',
    options: toBooleanOptions('できる', 'できない'),
  },
  hasCamera: { label: '防犯カメラ', options: toBooleanOptions('あり', 'なし') },
}

export const CONDITION_KEYS = Object.keys(
  CONDITION_DEFINITIONS
) as (keyof ParkingConditions)[]

/** 条件の値を表示名にする */
export function getConditionValueLabel(
  key: keyof ParkingConditions,
  value: string | boolean
): string {
  const options: ParkingOption<string | boolean>[] =
    CONDITION_DEFINITIONS[key].options
  return options.find((option) => option.value === value)?.label ?? ''
}

const DISPLACEMENT_CLASS_LABELS: Record<DisplacementClass, string> = {
  UP_TO_50: '50cc以下',
  UP_TO_125: '51〜125cc',
  UP_TO_250: '126〜250cc',
  UP_TO_400: '251〜400cc',
  OVER_400: '401cc以上',
}

export const formatDisplacementClass = (value: DisplacementClass): string =>
  DISPLACEMENT_CLASS_LABELS[value]

/** 判定の理由を文にする */
export function formatFitReason(
  reason: ParkingFitReason,
  hasReports: boolean
): string {
  switch (reason.code) {
    case 'PARKED_REPORT':
      return `${formatDisplacementClass(reason.displacementClass)}で置けた報告があります`
    case 'FAILED_REPORT': {
      const failReason = FAIL_REASON_LABELS[reason.failReason]
      return reason.failReason === 'NOT_ALLOWED' || !reason.displacementClass
        ? `「${failReason}」の報告があります`
        : `${formatDisplacementClass(reason.displacementClass)}で「${failReason}」の報告があります`
    }
    case 'WITHIN_LIMIT':
      return reason.displacementLimit === 'NO_LIMIT'
        ? '排気量の制限はありません。愛車と同じ大きさで置けた報告はまだありません'
        : `${DISPLACEMENT_LIMIT_LABELS[reason.displacementLimit]}の制限の範囲内です`
    case 'OVER_LIMIT':
      return `${DISPLACEMENT_LIMIT_LABELS[reason.displacementLimit]}の制限があります`
    case 'NO_INFORMATION':
      return hasReports
        ? '愛車で置けるかは、まだわかりません'
        : 'まだ報告がありません'
  }
}

/** 距離を 10m 単位（1km 以上は 0.1km 単位）で表す */
export function formatDistance(meters: number): string {
  const rounded = Math.round(meters / 10) * 10
  return rounded < 1000 ? `${rounded}m` : `${(meters / 1000).toFixed(1)}km`
}

/** `YYYY-MM` を「YYYY年M月」にする */
export function formatYearMonth(yearMonth: string): string {
  const [year, month] = yearMonth.split('-')
  return `${year}年${Number(month)}月`
}
