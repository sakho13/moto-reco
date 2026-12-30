'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import {
  toMonthIndex,
  toYearMonth,
  type YearMonth,
} from '@repo/shared-domain/monthlyFuelEfficiency'
import { Button } from '@repo/ui/button'
import { Select, type SelectOption } from '@repo/ui/select'
import styles from './FuelMonthPager.module.css'

const MONTHS_PER_YEAR = 12

type Props = {
  monthIndex: number
  firstMonthIndex: number
  lastMonthIndex: number
  onChange: (monthIndex: number) => void
}

/**
 * 表示する月を選ぶ
 *
 * @remarks
 * 前後の月への移動と、年・月の直接選択ができる。
 * 年だけを変えると月はそのまま残り、選べる範囲を外れる場合は端の月になる。
 */
export function FuelMonthPager({
  monthIndex,
  firstMonthIndex,
  lastMonthIndex,
  onChange,
}: Props) {
  const { year, month } = toYearMonth(monthIndex)
  const firstYear = toYearMonth(firstMonthIndex).year
  const lastYear = toYearMonth(lastMonthIndex).year

  const yearOptions: SelectOption[] = Array.from(
    { length: lastYear - firstYear + 1 },
    (_, offset) => {
      const value = lastYear - offset
      return { value: String(value), label: `${value}年` }
    }
  )
  const monthOptions: SelectOption[] = Array.from(
    { length: MONTHS_PER_YEAR },
    (_, offset) => {
      const value = offset + 1
      const optionIndex = toMonthIndex({ year, month: value })
      return {
        value: String(value),
        label: `${value}月`,
        disabled: optionIndex < firstMonthIndex || optionIndex > lastMonthIndex,
      }
    }
  )

  const handleSelect = (selected: YearMonth) => {
    onChange(
      Math.min(
        Math.max(toMonthIndex(selected), firstMonthIndex),
        lastMonthIndex
      )
    )
  }

  return (
    <div className={styles.pager} role="group" aria-label="表示する月">
      <Button
        type="button"
        variant="cloud"
        size="icon"
        aria-label="前の月"
        disabled={monthIndex <= firstMonthIndex}
        onClick={() => onChange(monthIndex - 1)}
      >
        <ChevronLeft size={20} strokeWidth={2} aria-hidden="true" />
      </Button>
      <div className={styles.selects}>
        <div className={styles.year}>
          <Select
            aria-label="年"
            className={styles.select}
            options={yearOptions}
            value={String(year)}
            onChange={(event) =>
              handleSelect({ year: Number(event.target.value), month })
            }
          />
        </div>
        <div className={styles.month}>
          <Select
            aria-label="月"
            className={styles.select}
            options={monthOptions}
            value={String(month)}
            onChange={(event) =>
              handleSelect({ year, month: Number(event.target.value) })
            }
          />
        </div>
      </div>
      <Button
        type="button"
        variant="cloud"
        size="icon"
        aria-label="次の月"
        disabled={monthIndex >= lastMonthIndex}
        onClick={() => onChange(monthIndex + 1)}
      >
        <ChevronRight size={20} strokeWidth={2} aria-hidden="true" />
      </Button>
    </div>
  )
}
