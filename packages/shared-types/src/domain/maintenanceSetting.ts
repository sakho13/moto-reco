import type { MyUserBikeId } from './bike'
import type { MaintenanceItem, MaintenanceType } from './maintenance'

/**
 * マイバイクごとのメンテナンス項目の設定
 *
 * @remarks
 * 設定がある項目は、この点検間隔で既定値を丸ごと置き換える。
 * 点検間隔の null は「その目安なし」を表す（既定値を引き継ぐ意味ではない）。
 */
export type MaintenanceSetting = {
  myUserBikeId: MyUserBikeId
  type: MaintenanceType
  recommendedMileageInterval: number | null // 点検間隔（km）
  recommendedPeriodMonths: number | null // 点検間隔（月）
  isEnabled: boolean // false: 点検予定・通知の対象外
}

/**
 * メンテナンス項目設定の更新・削除APIのレスポンス
 */
export type ApiResponseMaintenanceSetting = {
  maintenanceItem: MaintenanceItem
}
