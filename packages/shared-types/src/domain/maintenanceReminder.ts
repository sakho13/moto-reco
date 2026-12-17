import type { MyUserBikeId } from './bike'
import type { MaintenanceType } from './maintenance'

/**
 * メンテナンス通知の段階
 *
 * - UPCOMING: 点検の何km前・何日前に達した
 * - OVERDUE: 点検時期を過ぎた
 */
export const MAINTENANCE_REMINDER_STAGES = ['UPCOMING', 'OVERDUE'] as const

export type MaintenanceReminderStage =
  (typeof MAINTENANCE_REMINDER_STAGES)[number]

/**
 * メンテナンス通知の対象になった項目1件分
 */
export type MaintenanceReminderItem = {
  type: MaintenanceType
  typeName: string
  stage: MaintenanceReminderStage
  maintenanceId: string // 周期の起点の整備記録ID
  dueMileage: number | null // 次の点検の走行距離（km）。走行距離の目安がない項目は null
  remainingMileage: number | null // 次の点検までの残り走行距離（km）。負の値は超過
  dueDate: Date | null // 次の点検の日付。期間の目安がない項目は null
  remainingDays: number | null // 次の点検までの残り日数（JSTの暦日）。負の値は超過
}

/**
 * メンテナンス通知（NotificationType: BIKE_MAINTENANCE_REMINDER）の metadata
 */
export type MaintenanceReminderNotificationMetadata = {
  myUserBikeId: MyUserBikeId
  items: {
    type: MaintenanceType
    stage: MaintenanceReminderStage
  }[]
}
