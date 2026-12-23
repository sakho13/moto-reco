import {
  INSURANCE_EXPIRING_SOON_DAYS,
  type Insurance,
  type InsuranceStatus,
} from '@repo/shared-types'
import {
  addDaysToDateOnly,
  countDateOnlyDays,
  toJstDateOnly,
} from './dateOnlyMath'

/**
 * 状態の判定に使う保険の要約
 */
export type InsuranceStatusTarget = Pick<
  Insurance,
  'insuranceId' | 'type' | 'startDate' | 'endDate'
>

/**
 * 保険1件の期限の状態
 */
export type InsuranceStatusSummary = {
  status: InsuranceStatus
  /** 満了日を過ぎたか */
  isExpired: boolean
  /** 満了日までの残り日数（JST の暦日。満了日当日は 0、過ぎたら負） */
  daysUntilExpiry: number
}

/**
 * 保険の期限の状態を判定するドメインサービス
 *
 * @remarks
 * 今日（JST の暦日）と保険期間から状態を決める。
 * - 開始日より前なら `NOT_STARTED`
 * - 満了日を過ぎたら `EXPIRED`、満了まで `INSURANCE_EXPIRING_SOON_DAYS` 日以内なら `EXPIRING_SOON`
 * - `EXPIRED` / `EXPIRING_SOON` でも、更新済み（{@link isRenewed}）なら `RENEWED`
 * - それ以外は `ACTIVE`
 */
export class InsuranceStatusService {
  /**
   * 保険1件の状態を返す
   *
   * @param target 判定する保険
   * @param siblings 同じマイバイクの保険（target を含んでもよい）
   * @param now 判定の基準時刻
   */
  public evaluate(
    target: InsuranceStatusTarget,
    siblings: readonly InsuranceStatusTarget[],
    now: Date
  ): InsuranceStatusSummary {
    const today = toJstDateOnly(now)
    const daysUntilExpiry = countDateOnlyDays(today, target.endDate)
    const isExpired = daysUntilExpiry < 0

    return {
      status: this.toStatus(target, siblings, today, daysUntilExpiry),
      isExpired,
      daysUntilExpiry,
    }
  }

  /**
   * 更新済みか（同じ種別で、満了日の翌日までに始まり、より後に満了する契約があるか）を返す
   */
  public isRenewed(
    target: InsuranceStatusTarget,
    siblings: readonly InsuranceStatusTarget[]
  ): boolean {
    const renewalDeadline = addDaysToDateOnly(target.endDate, 1)
    return siblings.some(
      (other) =>
        other.insuranceId !== target.insuranceId &&
        other.type === target.type &&
        other.endDate > target.endDate &&
        other.startDate <= renewalDeadline
    )
  }

  private toStatus(
    target: InsuranceStatusTarget,
    siblings: readonly InsuranceStatusTarget[],
    today: string,
    daysUntilExpiry: number
  ): InsuranceStatus {
    if (today < target.startDate) {
      return 'NOT_STARTED'
    }
    if (daysUntilExpiry > INSURANCE_EXPIRING_SOON_DAYS) {
      return 'ACTIVE'
    }
    if (this.isRenewed(target, siblings)) {
      return 'RENEWED'
    }
    return daysUntilExpiry < 0 ? 'EXPIRED' : 'EXPIRING_SOON'
  }
}
