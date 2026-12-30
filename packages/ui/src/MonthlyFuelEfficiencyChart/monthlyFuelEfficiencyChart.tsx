'use client'

import styles from './monthlyFuelEfficiencyChart.module.css'

/** 1か月分の表示データ */
export type MonthlyFuelEfficiencyChartItem = {
  /** 1〜12 */
  month: number
  /** 月の平均燃費 (km/L)。燃費を算出できない月は null */
  average: number | null
  /** 月の最高燃費 (km/L)。燃費を算出できない月は null */
  best: number | null
  /** 月の最低燃費 (km/L)。燃費を算出できない月は null */
  worst: number | null
  /** 選択できない月（記録の範囲外）かどうか */
  disabled: boolean
}

export type MonthlyFuelEfficiencyChartProps = {
  /** 表示する月。左から並べる順に渡す */
  items: readonly MonthlyFuelEfficiencyChartItem[]
  /** 縦軸の範囲と目盛り (km/L)。`items` と `overallAverage` の値がすべて収まること */
  axis: { min: number; max: number; ticks: readonly number[] }
  /** 全体平均の燃費 (km/L)。null なら平均線を引かない */
  overallAverage: number | null
  /** 選択中の月（1〜12） */
  selectedMonth: number
  onSelectMonth: (month: number) => void
}

function buildItemLabel(item: MonthlyFuelEfficiencyChartItem): string {
  if (item.average === null || item.best === null || item.worst === null) {
    return `${item.month}月 燃費の記録なし`
  }
  return `${item.month}月 平均${item.average.toFixed(1)}、最高${item.best.toFixed(1)}、最低${item.worst.toFixed(1)} km/L`
}

/**
 * 月ごとの燃費グラフ
 *
 * @remarks
 * 縦の帯が月の最低〜最高、横線が月の平均、破線が全体平均を表す。
 * 月の列がそのままボタンになり、押すと `onSelectMonth` を呼ぶ。
 */
export function MonthlyFuelEfficiencyChart({
  items,
  axis,
  overallAverage,
  selectedMonth,
  onSelectMonth,
}: MonthlyFuelEfficiencyChartProps) {
  const toPercent = (value: number) =>
    ((value - axis.min) / (axis.max - axis.min)) * 100

  return (
    <div className={styles.chart}>
      <div className={styles.plotRow}>
        <div className={styles.axis} aria-hidden="true">
          {axis.ticks.map((tick) => (
            <span
              key={tick}
              className={styles.tick}
              style={{ bottom: `${toPercent(tick)}%` }}
            >
              {tick}
            </span>
          ))}
        </div>

        <div className={styles.plot}>
          {axis.ticks.map((tick) => (
            <div
              key={tick}
              className={styles.gridLine}
              style={{ bottom: `${toPercent(tick)}%` }}
            />
          ))}

          <div className={styles.columns} role="group" aria-label="月を選ぶ">
            {items.map((item) => {
              const label = buildItemLabel(item)
              return (
                <button
                  key={item.month}
                  type="button"
                  className={styles.column}
                  aria-label={label}
                  aria-pressed={item.month === selectedMonth}
                  title={label}
                  disabled={item.disabled}
                  onClick={() => onSelectMonth(item.month)}
                >
                  {item.best !== null && item.worst !== null && (
                    <span
                      className={styles.range}
                      style={{
                        bottom: `${toPercent(item.worst)}%`,
                        height: `${toPercent(item.best) - toPercent(item.worst)}%`,
                      }}
                    />
                  )}
                  {item.average !== null && (
                    <span
                      className={styles.average}
                      style={{ bottom: `${toPercent(item.average)}%` }}
                    />
                  )}
                </button>
              )
            })}
          </div>

          {overallAverage !== null && (
            <div
              className={styles.overallLine}
              style={{ bottom: `${toPercent(overallAverage)}%` }}
            />
          )}
        </div>
      </div>

      <div className={styles.months} aria-hidden="true">
        {items.map((item) => (
          <span
            key={item.month}
            className={styles.month}
            data-selected={item.month === selectedMonth}
          >
            {item.month}
          </span>
        ))}
      </div>

      <ul className={styles.legend}>
        <li className={styles.legendItem}>
          <span className={styles.legendRange} />
          最低から最高
        </li>
        <li className={styles.legendItem}>
          <span className={styles.legendAverage} />
          月の平均
        </li>
        {overallAverage !== null && (
          <li className={styles.legendItem}>
            <span className={styles.legendOverall} />
            全体平均 {overallAverage.toFixed(1)}
          </li>
        )}
        <li className={styles.legendItem}>縦は km/L</li>
      </ul>
    </div>
  )
}
