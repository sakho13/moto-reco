'use client'

import Link from 'next/link'
import {
  buildFuelEfficiencyAxis,
  getMonthIndex,
  type MonthlyFuelEfficiencySummary,
  toMonthIndex,
  toYearMonth,
} from '@repo/shared-domain/monthlyFuelEfficiency'
import type { ApiResponseFuelLogDetail } from '@repo/shared-types'
import {
  MonthlyFuelEfficiencyChart,
  type MonthlyFuelEfficiencyChartItem,
} from '@repo/ui/monthlyFuelEfficiencyChart'
import { FuelEfficiencyLedger } from './FuelEfficiencyLedger'
import { FuelMonthSummary } from './FuelMonthSummary'
import styles from './FuelMonthView.module.css'

const MONTHS_PER_YEAR = 12

type Props = {
  /** 給油履歴の全件（給油日の新しい順） */
  fuelLogs: readonly ApiResponseFuelLogDetail[]
  summary: MonthlyFuelEfficiencySummary
  monthIndex: number
  firstMonthIndex: number
  lastMonthIndex: number
  onMonthChange: (monthIndex: number) => void
  onEdit: (fuelLogId: string) => void
  /** 全期間の一覧へのリンク先 */
  allHref: string
}

/** 選んだ月の燃費を、全体平均やほかの月と比べる「月の控え」 */
export function FuelMonthView({
  fuelLogs,
  summary,
  monthIndex,
  firstMonthIndex,
  lastMonthIndex,
  onMonthChange,
  onEdit,
  allHref,
}: Props) {
  const { year, month } = toYearMonth(monthIndex)
  const monthly = summary.months.get(monthIndex)
  const hasExtremes = monthly !== undefined && monthly.measuredCount >= 2

  const chartItems: MonthlyFuelEfficiencyChartItem[] = Array.from(
    { length: MONTHS_PER_YEAR },
    (_, offset) => {
      const itemIndex = toMonthIndex({ year, month: offset + 1 })
      const item = summary.months.get(itemIndex)
      return {
        month: offset + 1,
        average: item?.average ?? null,
        best: item?.best?.fuelEfficiency ?? null,
        worst: item?.worst?.fuelEfficiency ?? null,
        disabled: itemIndex < firstMonthIndex || itemIndex > lastMonthIndex,
      }
    }
  )
  const axis = buildFuelEfficiencyAxis(
    [
      summary.overallAverage,
      ...chartItems.flatMap((item) => [item.best, item.worst]),
    ].filter((value) => value !== null)
  )

  const monthFuelLogs = fuelLogs.filter(
    (log) => getMonthIndex(new Date(log.refueledAt)) === monthIndex
  )

  return (
    <div className={styles.view}>
      <div className={styles.overview}>
        <FuelMonthSummary
          month={month}
          monthly={monthly}
          overallAverage={summary.overallAverage}
          overallMeasuredCount={summary.measuredCount}
        />

        {axis && (
          <section className={styles.section} data-testid="fuel-month-chart">
            <div className={styles.head}>
              <h2 className={styles.title}>月ごとの燃費</h2>
              <span className={styles.hint}>押すとその月に切り替わる</span>
            </div>
            <MonthlyFuelEfficiencyChart
              items={chartItems}
              axis={axis}
              overallAverage={summary.overallAverage}
              selectedMonth={month}
              onSelectMonth={(selected) =>
                onMonthChange(toMonthIndex({ year, month: selected }))
              }
            />
          </section>
        )}
      </div>

      <section className={styles.section} data-testid="fuel-month-ledger">
        <div className={styles.head}>
          <h2 className={styles.title}>{month}月の給油</h2>
          <Link href={allHref} className={styles.allLink}>
            すべて見る →
          </Link>
        </div>
        {monthFuelLogs.length > 0 ? (
          <FuelEfficiencyLedger
            fuelLogs={monthFuelLogs}
            allFuelLogs={fuelLogs}
            overallAverage={summary.overallAverage}
            bestFuelLogId={hasExtremes ? monthly.best?.fuelLogId : null}
            worstFuelLogId={hasExtremes ? monthly.worst?.fuelLogId : null}
            onEdit={onEdit}
          />
        ) : (
          <p className={styles.hint}>この月の給油はありません</p>
        )}
      </section>
    </div>
  )
}
