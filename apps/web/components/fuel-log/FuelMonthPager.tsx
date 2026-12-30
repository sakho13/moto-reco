'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { toYearMonth } from '@repo/shared-domain/monthlyFuelEfficiency'
import { Button } from '@repo/ui/button'
import styles from './FuelMonthPager.module.css'

type Props = {
  monthIndex: number
  firstMonthIndex: number
  lastMonthIndex: number
  onChange: (monthIndex: number) => void
}

/** 表示する月を前後に切り替える */
export function FuelMonthPager({
  monthIndex,
  firstMonthIndex,
  lastMonthIndex,
  onChange,
}: Props) {
  const { year, month } = toYearMonth(monthIndex)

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
      <span className={styles.label} aria-live="polite">
        {year}年{month}月
      </span>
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
