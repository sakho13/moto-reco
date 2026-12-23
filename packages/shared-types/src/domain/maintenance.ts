// メンテナンスカテゴリ（保険は別エンドポイントで管理）
export const MAINTENANCE_CATEGORIES = [
  'BRAKE', // ブレーキ装置
  'ENGINE', // エンジン
  'TRANSMISSION', // 動力伝達装置
  'TIRE', // タイヤ
  'ELECTRIC', // 電気装置
  'INSPECTION', // 点検
] as const

export type MaintenanceCategory = (typeof MAINTENANCE_CATEGORIES)[number]

/**
 * メンテナンスカテゴリの表示名（並び順は `MAINTENANCE_CATEGORIES` に従う）
 */
export const MAINTENANCE_CATEGORY_NAMES: Readonly<
  Record<MaintenanceCategory, string>
> = {
  BRAKE: 'ブレーキ装置',
  ENGINE: 'エンジン',
  TRANSMISSION: '動力伝達装置',
  TIRE: 'タイヤ',
  ELECTRIC: '電気装置',
  INSPECTION: '点検',
}

// メンテナンスタイプ（保険は除外）
export const MAINTENANCE_TYPES = [
  // ブレーキ装置
  'BRAKE_FLUID',
  'FRONT_BRAKE_PAD',
  'REAR_BRAKE_PAD',
  'MASTER_CYLINDER_CUP',
  'BRAKE_CALIPER_SEAL',
  'BRAKE_CABLE',
  // エンジン
  'SPARK_PLUG',
  'COOLANT',
  'ENGINE_OIL',
  'OIL_CLEANER',
  // 動力伝達装置
  'TRANSMISSION_OIL',
  'DRIVE_CHAIN',
  'DRIVE_BELT',
  // タイヤ
  'FRONT_TIRE',
  'REAR_TIRE',
  // 電気装置
  'BATTERY',
  'LIGHT',
  'TURN_SIGNAL',
  'HORN',
  // 点検
  'PERIODIC_INSPECTION',
] as const

export type MaintenanceType = (typeof MAINTENANCE_TYPES)[number]

/**
 * メンテナンス項目の定義（`MAINTENANCE_ITEMS_MASTER` の1件）
 *
 * @remarks
 * 推奨間隔は全車種共通の既定値。null は該当する推奨間隔がないことを表す。
 */
export type MaintenanceItemDefinition = {
  type: MaintenanceType
  category: MaintenanceCategory
  typeName: string
  categoryName: string
  recommendedMileageInterval: number | null // 推奨走行距離間隔（km）
  recommendedPeriodMonths: number | null // 推奨期間間隔（月）
  description?: string
}

/**
 * マイバイクの設定を反映したメンテナンス項目
 *
 * @remarks
 * `recommendedMileageInterval` / `recommendedPeriodMonths` は設定を反映した値。
 * 設定がない項目は既定値と同じになる。
 */
export type MaintenanceItem = MaintenanceItemDefinition & {
  id: string // ユニークID: {userBikeId}_{maintenanceType}
  defaultRecommendedMileageInterval: number | null // 既定の推奨走行距離間隔（km）
  defaultRecommendedPeriodMonths: number | null // 既定の推奨期間間隔（月）
  isEnabled: boolean // false: 点検予定・通知の対象外
  isCustomized: boolean // マイバイクの設定があるか
}

// API型定義
export type ApiResponseMaintenanceItems = {
  maintenanceItems: MaintenanceItem[]
}
