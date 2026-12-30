'use client'

import {
  compareWithOverallAverage,
  type FuelEfficiencyLevel,
  type FuelEfficiencyRecord,
  type MonthlyFuelEfficiency,
} from '@repo/shared-domain/monthlyFuelEfficiency'
import styles from './FuelMonthSummary.module.css'

const DASH = '—'

/** 最高・最低を出すのに必要な、燃費を算出できた給油の回数 */
const MIN_COUNT_FOR_EXTREMES = 2

const LEVEL_LABELS: Record<FuelEfficiencyLevel, string> = {
  lower: 'いつもより低め',
  usual: 'いつもどおり',
  higher: 'いつもよりよく走った',
}

type Props = {
  /** 1〜12 */
  month: number
  /** その月の集計。給油が無い月は undefined */
  monthly: MonthlyFuelEfficiency | undefined
  overallAverage: number | null
  /** 全記録のうち、燃費を算出できた給油の回数 */
  overallMeasuredCount: number
}

function formatDay(record: FuelEfficiencyRecord): string {
  const date = new Date(record.refueledAt)
  return `${date.getMonth() + 1}/${date.getDate()}`
}

function buildRefuelCountText({
  refuelCount,
  measuredCount,
}: MonthlyFuelEfficiency): string {
  return measuredCount === 0 || measuredCount === refuelCount
    ? `給油${refuelCount}回`
    : `給油${refuelCount}回のうち${measuredCount}回で計算`
}

function buildDiffText(diff: number): string {
  if (diff === 0) return '全体平均と同じ'
  return `全体平均より ${Math.abs(diff).toFixed(1)} ${diff > 0 ? '多い' : '少ない'}`
}

type FigureProps = {
  label: string
  value: string
  note: string
}

function Figure({ label, value, note }: FigureProps) {
  return (
    <div className={styles.figure}>
      <dt className={styles.figureLabel}>{label}</dt>
      <dd className={styles.figureValue}>{value}</dd>
      <dd className={styles.figureNote}>{note}</dd>
    </div>
  )
}

/** 選んだ月の平均・最高・最低と、全体平均 */
export function FuelMonthSummary({
  month,
  monthly,
  overallAverage,
  overallMeasuredCount,
}: Props) {
  const overallValue = overallAverage?.toFixed(1) ?? DASH
  const overallNote =
    overallMeasuredCount > 0 ? `これまでの${overallMeasuredCount}回` : ''

  if (!monthly) {
    return (
      <section data-testid="fuel-month-summary">
        <h1 className={styles.emptyTitle}>{month}月は給油の記録なし</h1>
        {overallAverage !== null && (
          <p className={styles.note}>
            全体平均は {overallValue} km/L（{overallNote}）
          </p>
        )}
      </section>
    )
  }

  const { average, best, worst, measuredCount } = monthly
  const hasExtremes =
    measuredCount >= MIN_COUNT_FOR_EXTREMES && best !== null && worst !== null
  const pendingNote = measuredCount === 1 ? '2回目から表示' : ''
  const comparison =
    average !== null &&
    overallAverage !== null &&
    overallMeasuredCount > measuredCount
      ? compareWithOverallAverage(average, overallAverage)
      : null

  return (
    <section className={styles.section} data-testid="fuel-month-summary">
      <div>
        <h1 className={styles.heading}>
          {month}月の平均（{buildRefuelCountText(monthly)}）
        </h1>
        <p className={styles.average}>
          {average?.toFixed(1) ?? DASH}
          <span className={styles.unit}>km/L</span>
        </p>
        {comparison ? (
          <p className={styles.verdictLine}>
            <span className={styles.verdict}>
              {LEVEL_LABELS[comparison.level]}
            </span>
            <span className={styles.note}>
              {buildDiffText(comparison.diff)}
            </span>
          </p>
        ) : (
          <p className={styles.note}>
            {average === null
              ? '満タン給油を2回続けると平均を計算できます'
              : 'ほかの月の記録がたまると、いつもと比べられます'}
          </p>
        )}
      </div>

      <dl className={styles.figures}>
        <Figure
          label={`${month}月の最高`}
          value={hasExtremes ? best.fuelEfficiency.toFixed(1) : DASH}
          note={hasExtremes ? formatDay(best) : pendingNote}
        />
        <Figure
          label={`${month}月の最低`}
          value={hasExtremes ? worst.fuelEfficiency.toFixed(1) : DASH}
          note={hasExtremes ? formatDay(worst) : pendingNote}
        />
        <Figure label="全体平均" value={overallValue} note={overallNote} />
      </dl>
    </section>
  )
}
