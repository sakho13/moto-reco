import type {
  MaintenanceReminderItem,
  MaintenanceReminderStage,
  MaintenanceType,
} from '@repo/shared-types'
import type { ResolvedMaintenanceItem } from './MaintenanceItemResolutionService'
import {
  calculateMileageSchedule,
  calculatePeriodSchedule,
  countJstCalendarDays,
  findLastMaintenanceLog,
} from './maintenanceScheduleMath'

/**
 * 判定に使う整備記録の要約
 */
export type MaintenanceReminderLogSummary = {
  id: string
  performedAt: Date
  mileage: number
  types: readonly MaintenanceType[]
}

/**
 * 送った記録のキー（周期の起点の整備記録と段階の組）
 */
export type MaintenanceReminderSentKey = {
  type: MaintenanceType
  maintenanceId: string
  stage: MaintenanceReminderStage
}

export type MaintenanceReminderEvaluationInput = {
  /** 判定の基準時刻 */
  now: Date
  /** 車両の総走行距離（km） */
  currentMileage: number
  /** マイバイクの設定を反映したメンテナンス項目 */
  items: readonly Pick<
    ResolvedMaintenanceItem,
    | 'type'
    | 'typeName'
    | 'recommendedMileageInterval'
    | 'recommendedPeriodMonths'
    | 'isEnabled'
  >[]
  /** 対象車両の整備記録（順序は問わない） */
  maintenanceLogs: readonly MaintenanceReminderLogSummary[]
  /** 点検の何km前に知らせるか */
  mileageBefore: number
  /** 点検の何日前に知らせるか */
  daysBefore: number
  /** この車両で送った記録 */
  sentKeys: readonly MaintenanceReminderSentKey[]
}

export type MaintenanceReminderEvaluationResult = {
  /** 今回知らせる項目（項目の定義順） */
  reminders: MaintenanceReminderItem[]
  /** 送った記録として保存するキー。OVERDUE を知らせる項目は UPCOMING のキーも含む */
  keysToRecord: MaintenanceReminderSentKey[]
}

type MaintenanceReminderTarget =
  MaintenanceReminderEvaluationInput['items'][number]

/**
 * メンテナンス通知の対象を判定するドメインサービス
 *
 * @remarks
 * 前回の記録（周期の起点）と点検間隔から次の点検を求め、段階を判定する。
 * - 残り走行距離か残り日数（JST の暦日）のどちらかが 0 以下なら `OVERDUE`
 * - そうでなく、残り走行距離が `mileageBefore` 以下か残り日数が `daysBefore` 以下なら `UPCOMING`
 * - 通知オフ・点検間隔なし・前回の記録なしの項目は対象外
 * - 1周期につき各段階1回まで。`OVERDUE` を送った周期は `UPCOMING` も知らせない
 */
export class MaintenanceReminderEvaluationService {
  public evaluate(
    input: MaintenanceReminderEvaluationInput
  ): MaintenanceReminderEvaluationResult {
    const sentKeys = new Set(input.sentKeys.map((key) => this.toKeyString(key)))
    const isSent = (key: MaintenanceReminderSentKey): boolean =>
      sentKeys.has(this.toKeyString(key))

    const reminders: MaintenanceReminderItem[] = []
    const keysToRecord: MaintenanceReminderSentKey[] = []

    for (const item of input.items) {
      const reminder = this.evaluateItem(item, input)
      if (!reminder) {
        continue
      }

      const keyOf = (
        stage: MaintenanceReminderStage
      ): MaintenanceReminderSentKey => ({
        type: reminder.type,
        maintenanceId: reminder.maintenanceId,
        stage,
      })

      if (isSent(keyOf('OVERDUE')) || isSent(keyOf(reminder.stage))) {
        continue
      }

      reminders.push(reminder)
      keysToRecord.push(keyOf(reminder.stage))
      if (reminder.stage === 'OVERDUE' && !isSent(keyOf('UPCOMING'))) {
        keysToRecord.push(keyOf('UPCOMING'))
      }
    }

    return { reminders, keysToRecord }
  }

  private evaluateItem(
    item: MaintenanceReminderTarget,
    input: MaintenanceReminderEvaluationInput
  ): MaintenanceReminderItem | null {
    if (!item.isEnabled) {
      return null
    }
    if (
      item.recommendedMileageInterval === null &&
      item.recommendedPeriodMonths === null
    ) {
      return null
    }

    const lastLog = findLastMaintenanceLog(item.type, input.maintenanceLogs)
    if (!lastLog) {
      return null
    }

    const mileage =
      item.recommendedMileageInterval !== null
        ? calculateMileageSchedule(
            lastLog,
            item.recommendedMileageInterval,
            input.currentMileage
          )
        : null
    const dueDate =
      item.recommendedPeriodMonths !== null
        ? calculatePeriodSchedule(
            lastLog,
            item.recommendedPeriodMonths,
            input.now
          ).dueDate
        : null
    const remainingMileage = mileage ? mileage.remainingMileage : null
    const remainingDays =
      dueDate !== null ? countJstCalendarDays(input.now, dueDate) : null

    const stage = this.toStage(remainingMileage, remainingDays, input)
    if (!stage) {
      return null
    }

    return {
      type: item.type,
      typeName: item.typeName,
      stage,
      maintenanceId: lastLog.id,
      dueMileage: mileage ? mileage.dueMileage : null,
      remainingMileage,
      dueDate,
      remainingDays,
    }
  }

  private toStage(
    remainingMileage: number | null,
    remainingDays: number | null,
    thresholds: Pick<
      MaintenanceReminderEvaluationInput,
      'mileageBefore' | 'daysBefore'
    >
  ): MaintenanceReminderStage | null {
    if (
      (remainingMileage !== null && remainingMileage <= 0) ||
      (remainingDays !== null && remainingDays <= 0)
    ) {
      return 'OVERDUE'
    }
    if (
      (remainingMileage !== null &&
        remainingMileage <= thresholds.mileageBefore) ||
      (remainingDays !== null && remainingDays <= thresholds.daysBefore)
    ) {
      return 'UPCOMING'
    }
    return null
  }

  private toKeyString(key: MaintenanceReminderSentKey): string {
    return `${key.type}:${key.maintenanceId}:${key.stage}`
  }
}
