import type {
  ParkingConditions,
  ParkingConditionTallies,
  ParkingConditionTally,
  ParkingReservation,
} from '@repo/shared-types'
import type { ParkingPlaceReportEntity } from '../entities/ParkingPlaceReportEntity'

/** 集計に使う報告の期間（年） */
const EFFECTIVE_YEARS = 2
/** 最後の確認からこの年数を過ぎたら「要確認」とする */
const STALE_YEARS = 1

export type ParkingPlaceSummary = {
  /** 集計に使った報告（1人1件、新しい順） */
  effectiveReports: ParkingPlaceReportEntity[]
  conditions: ParkingConditionTallies
  /** 最後に確認された日（YYYY-MM-DD） */
  lastVisitedOn: string | null
  isStale: boolean
}

/**
 * 暦日の `years` 年前の暦日を返す
 *
 * @remarks
 * 2月29日の応当日がない年は2月28日にする。
 */
const subtractYears = (dateOnly: string, years: number): string => {
  const year = String(Number(dateOnly.slice(0, 4)) - years).padStart(4, '0')
  const shifted = `${year}${dateOnly.slice(4)}`
  const date = new Date(`${shifted}T00:00:00Z`)
  return date.toISOString().slice(0, 10) === shifted ? shifted : `${year}-02-28`
}

/** 訪問日の新しい順（同じ日なら報告した時刻の新しい順） */
const compareNewestFirst = (
  a: ParkingPlaceReportEntity,
  b: ParkingPlaceReportEntity
): number =>
  b.visitedOn.localeCompare(a.visitedOn) ||
  b.createdAt.getTime() - a.createdAt.getTime()

/**
 * 報告から、場所の条件と最終確認日をまとめるサービス
 *
 * @remarks
 * 訪問日が2年以内の報告のうち、1人につき最新の1件だけを使う。
 * 期限切れや退会で使える報告が変わるため、結果は保存せず読み取るたびに計算する。
 */
export class ParkingPlaceSummaryService {
  /**
   * 集計に使える最も古い訪問日（YYYY-MM-DD）
   */
  public getEffectiveSince(today: string): string {
    return subtractYears(today, EFFECTIVE_YEARS)
  }

  public summarize(
    reports: readonly ParkingPlaceReportEntity[],
    today: string
  ): ParkingPlaceSummary {
    const since = this.getEffectiveSince(today)
    const reporters = new Set<string>()
    const effectiveReports = reports
      .filter((report) => report.visitedOn >= since)
      .sort(compareNewestFirst)
      .filter((report) => {
        if (reporters.has(report.userId)) return false
        reporters.add(report.userId)
        return true
      })
    const lastVisitedOn = effectiveReports[0]?.visitedOn ?? null

    return {
      effectiveReports,
      conditions: {
        reservation: this.tallyReservation(effectiveReports),
        displacementLimit: this.tally(effectiveReports, 'displacementLimit'),
        roominess: this.tally(effectiveReports, 'roominess'),
        isCovered: this.tally(effectiveReports, 'isCovered'),
        surface: this.tally(effectiveReports, 'surface'),
        hasEntranceStep: this.tally(effectiveReports, 'hasEntranceStep'),
        paymentType: this.tally(effectiveReports, 'paymentType'),
        canGroundLock: this.tally(effectiveReports, 'canGroundLock'),
        hasCamera: this.tally(effectiveReports, 'hasCamera'),
      },
      lastVisitedOn,
      isStale:
        lastVisitedOn !== null &&
        lastVisitedOn <= subtractYears(today, STALE_YEARS),
    }
  }

  /**
   * 駐車の予約は、多数決ではなく最も新しい回答で決める
   *
   * @remarks
   * 途中から予約制に変わる場所が多く、多数決では古い「不要」が残って無駄足になるため。
   */
  private tallyReservation(
    newestFirst: readonly ParkingPlaceReportEntity[]
  ): ParkingConditionTally<ParkingReservation> | null {
    const answers = newestFirst.flatMap(
      (report) => report.answeredReservation ?? []
    )
    const value = answers[0]
    if (!value) return null
    return {
      value,
      agreedCount: answers.filter((answer) => answer === value).length,
      answeredCount: answers.length,
    }
  }

  /**
   * 多数決で値を決める。同数のときは新しい報告の値を使う
   */
  private tally<K extends keyof ParkingConditions>(
    newestFirst: readonly ParkingPlaceReportEntity[],
    key: K
  ): ParkingConditionTally<NonNullable<ParkingConditions[K]>> | null {
    const counts = new Map<NonNullable<ParkingConditions[K]>, number>()
    let answeredCount = 0
    for (const report of newestFirst) {
      const value = report.conditions[key]
      if (value === null) continue
      counts.set(value, (counts.get(value) ?? 0) + 1)
      answeredCount += 1
    }

    // Map は新しい報告の順に並ぶため、同数なら先に現れた値が残る
    let winner: ParkingConditionTally<
      NonNullable<ParkingConditions[K]>
    > | null = null
    for (const [value, agreedCount] of counts) {
      if (!winner || agreedCount > winner.agreedCount) {
        winner = { value, agreedCount, answeredCount }
      }
    }
    return winner
  }
}
