import {
  INSURANCE_TYPE_NAMES,
  type InsuranceId,
  type InsuranceReminderStage,
  type InsuranceType,
} from '@repo/shared-types'
import { countDateOnlyDays, toJstDateOnly } from './dateOnlyMath'
import type { InsuranceStatusTarget } from './InsuranceStatusService'

/**
 * 満了日を過ぎた保険を知らせる期間（満了日の翌日から数えた日数）
 *
 * @remarks
 * これより前に満了した保険は、更新の契約がなくても知らせない。
 * 機能を入れる前に満了した古い契約を、まとめて知らせないため。
 */
export const INSURANCE_EXPIRED_REMINDER_WINDOW_DAYS = 30

/**
 * 送った記録のキー（保険1件・段階ごとに1回だけ知らせる）
 */
export type InsuranceReminderSentKey = {
  insuranceId: InsuranceId
  stage: InsuranceReminderStage
}

/**
 * 満了通知の対象になった保険1件分
 */
export type InsuranceReminderItem = {
  insuranceId: InsuranceId
  type: InsuranceType
  typeName: string
  stage: InsuranceReminderStage
  /** 満了日（YYYY-MM-DD） */
  endDate: string
  /** 満了日までの残り日数（JST の暦日。満了日当日は 0、過ぎたら負） */
  remainingDays: number
}

export type InsuranceReminderEvaluationInput = {
  now: Date
  /** マイバイク1台分の保険（すべての契約） */
  insurances: readonly InsuranceStatusTarget[]
  /** 満了日の何日前に知らせるか（通知設定） */
  daysBefore: number
  /** 送った記録 */
  sentKeys: readonly InsuranceReminderSentKey[]
}

export type InsuranceReminderEvaluationResult = {
  /** 今回知らせる保険（送った記録がないもの） */
  reminders: InsuranceReminderItem[]
  /** 送った記録として入れるキー（reminders と同じ並び） */
  keysToRecord: InsuranceReminderSentKey[]
}

/**
 * 保険の満了通知の対象を判定するドメインサービス
 *
 * @remarks
 * マイバイク1台分の保険から、今日（JST の暦日）知らせるものを選ぶ。
 * - 満了日まで `daysBefore` 日以内（当日を含む）なら UPCOMING
 * - 満了日を過ぎて `INSURANCE_EXPIRED_REMINDER_WINDOW_DAYS` 日以内なら EXPIRED
 * - 同じ種類で、より後に満了する契約があるもの（更新済み・後の契約を登録済み）は知らせない
 * - 開始日より前の契約は知らせない
 * - 同じ保険・同じ段階は1回だけ知らせる（送った記録で判定する）
 */
export class InsuranceReminderEvaluationService {
  public evaluate(
    input: InsuranceReminderEvaluationInput
  ): InsuranceReminderEvaluationResult {
    const today = toJstDateOnly(input.now)
    const sent = new Set(
      input.sentKeys.map((key) => this.toKeyString(key.insuranceId, key.stage))
    )

    const reminders: InsuranceReminderItem[] = []
    for (const insurance of input.insurances) {
      if (today < insurance.startDate) continue
      if (this.isSuperseded(insurance, input.insurances)) continue

      const remainingDays = countDateOnlyDays(today, insurance.endDate)
      const stage = this.toStage(remainingDays, input.daysBefore)
      if (!stage) continue
      if (sent.has(this.toKeyString(insurance.insuranceId, stage))) continue

      reminders.push({
        insuranceId: insurance.insuranceId,
        type: insurance.type,
        typeName: INSURANCE_TYPE_NAMES[insurance.type],
        stage,
        endDate: insurance.endDate,
        remainingDays,
      })
    }

    return {
      reminders,
      keysToRecord: reminders.map((item) => ({
        insuranceId: item.insuranceId,
        stage: item.stage,
      })),
    }
  }

  private toStage(
    remainingDays: number,
    daysBefore: number
  ): InsuranceReminderStage | null {
    if (remainingDays < 0) {
      return -remainingDays <= INSURANCE_EXPIRED_REMINDER_WINDOW_DAYS
        ? 'EXPIRED'
        : null
    }
    return remainingDays <= daysBefore ? 'UPCOMING' : null
  }

  /**
   * 同じ種類で、より後に満了する契約があるか
   */
  private isSuperseded(
    target: InsuranceStatusTarget,
    insurances: readonly InsuranceStatusTarget[]
  ): boolean {
    return insurances.some(
      (other) =>
        other.insuranceId !== target.insuranceId &&
        other.type === target.type &&
        other.endDate > target.endDate
    )
  }

  private toKeyString(
    insuranceId: InsuranceId,
    stage: InsuranceReminderStage
  ): string {
    return `${insuranceId}:${stage}`
  }
}
