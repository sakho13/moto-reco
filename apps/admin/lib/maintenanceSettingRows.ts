import {
  MAINTENANCE_ITEMS_MASTER,
  type MaintenanceType,
} from '@repo/shared-types'

/** `GET /api/admin/my-bikes/[id]` の `maintenanceSettings` の1件 */
export type MaintenanceSettingRecord = {
  type: string
  recommendedMileageInterval: number | null
  recommendedPeriodMonths: number | null
  isEnabled: boolean
  updatedAt: string
}

/** マイバイク詳細の「点検間隔の設定」タブの1行 */
export type MaintenanceSettingRow = {
  type: MaintenanceType
  typeName: string
  categoryName: string
  defaultMileageInterval: number | null
  defaultPeriodMonths: number | null
  /** このバイクの設定。既定のままなら null */
  setting: MaintenanceSettingRecord | null
}

/**
 * メンテナンス項目の定義の順に、既定値とこのバイクの設定を並べた行を作る
 *
 * @remarks
 * 定義にない種別の設定は含めない。
 */
export function buildMaintenanceSettingRows(
  settings: readonly MaintenanceSettingRecord[]
): MaintenanceSettingRow[] {
  const settingByType = new Map(
    settings.map((setting) => [setting.type, setting])
  )

  return MAINTENANCE_ITEMS_MASTER.map((definition) => ({
    type: definition.type,
    typeName: definition.typeName,
    categoryName: definition.categoryName,
    defaultMileageInterval: definition.recommendedMileageInterval,
    defaultPeriodMonths: definition.recommendedPeriodMonths,
    setting: settingByType.get(definition.type) ?? null,
  }))
}

/**
 * 点検間隔を「3,000km / 6ヶ月」の形式で整形する
 *
 * @remarks
 * どちらも null（目安なし）のときは「目安なし」を返す。
 */
export function formatMaintenanceInterval(
  mileageInterval: number | null,
  periodMonths: number | null
): string {
  const parts: string[] = []
  if (mileageInterval !== null)
    parts.push(`${mileageInterval.toLocaleString('ja-JP')}km`)
  if (periodMonths !== null) parts.push(`${periodMonths}ヶ月`)
  return parts.length > 0 ? parts.join(' / ') : '目安なし'
}
