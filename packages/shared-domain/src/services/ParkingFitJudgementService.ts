import type {
  DisplacementClass,
  ParkingDisplacementLimit,
  ParkingFailReason,
  ParkingFit,
  ParkingFitReason,
} from '@repo/shared-types'
import type { ParkingPlaceReportEntity } from '../entities/ParkingPlaceReportEntity'
import type { ParkingPlaceSummary } from './ParkingPlaceSummaryService'

/** 排気量の上限（cc）。この値までを範囲内とみなす */
const LIMIT_DISPLACEMENT: Record<ParkingDisplacementLimit, number> = {
  MOPED_ONLY: 50,
  UP_TO_125: 125,
  UP_TO_250: 250,
  NO_LIMIT: Number.POSITIVE_INFINITY,
}

/** 自分以下の排気量で起きたら、自分も置けないとみなす理由 */
const SIZE_FAIL_REASONS: readonly ParkingFailReason[] = [
  'MOPED_ONLY',
  'SIZE_LIMIT',
  'TOO_NARROW',
]

export type ParkingFitJudgement = { fit: ParkingFit; reason: ParkingFitReason }

/**
 * 排気量を、他のユーザーに見せる区分にする
 */
export function toDisplacementClass(displacement: number): DisplacementClass {
  if (displacement <= 50) return 'UP_TO_50'
  if (displacement <= 125) return 'UP_TO_125'
  if (displacement <= 250) return 'UP_TO_250'
  if (displacement <= 400) return 'UP_TO_400'
  return 'OVER_400'
}

/**
 * 愛車の排気量で置けるかどうかを判定するサービス
 *
 * @remarks
 * 自分の排気量に当てはまる報告のうち最も新しいものを優先し、
 * 当てはまる報告がなければ排気量の上限で判定する。
 * 満車・営業時間外など、愛車の大きさに関係しない理由は判定に使わない。
 */
export class ParkingFitJudgementService {
  public judge(
    summary: Pick<ParkingPlaceSummary, 'effectiveReports' | 'conditions'>,
    displacement: number
  ): ParkingFitJudgement {
    for (const report of summary.effectiveReports) {
      const judgement = this.judgeByReport(report, displacement)
      if (judgement) return judgement
    }

    const displacementLimit = summary.conditions.displacementLimit?.value
    if (!displacementLimit) {
      return { fit: 'UNKNOWN', reason: { code: 'NO_INFORMATION' } }
    }
    return displacement <= LIMIT_DISPLACEMENT[displacementLimit]
      ? { fit: 'LIKELY', reason: { code: 'WITHIN_LIMIT', displacementLimit } }
      : { fit: 'NOT_FIT', reason: { code: 'OVER_LIMIT', displacementLimit } }
  }

  private judgeByReport(
    report: ParkingPlaceReportEntity,
    displacement: number
  ): ParkingFitJudgement | null {
    const reported = report.displacement

    if (report.couldPark) {
      if (reported === null || reported < displacement) return null
      return {
        fit: 'PARKED',
        reason: {
          code: 'PARKED_REPORT',
          displacementClass: toDisplacementClass(reported),
        },
      }
    }

    const failReason = report.failReasons.includes('NOT_ALLOWED')
      ? 'NOT_ALLOWED'
      : reported !== null && reported <= displacement
        ? report.failReasons.find((reason) =>
            SIZE_FAIL_REASONS.includes(reason)
          )
        : undefined
    if (!failReason) return null
    return {
      fit: 'NOT_FIT',
      reason: {
        code: 'FAILED_REPORT',
        failReason,
        displacementClass:
          reported === null ? null : toDisplacementClass(reported),
      },
    }
  }
}
