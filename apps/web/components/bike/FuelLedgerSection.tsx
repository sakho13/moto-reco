'use client'

import { useMemo, useState } from 'react'
import { estimateInitialFuelEfficiency } from '@repo/shared-domain/fuelLogSheet'
import type {
  ApiResponseFuelLogDetail,
  FuelLogPeriod,
} from '@repo/shared-types'
import { Button } from '@repo/ui/button'
import type { SelectOption } from '@repo/ui/select'
import { Select } from '@repo/ui/select'
import { KeywordSearchBar } from '@/components/common/KeywordSearchBar'
import { FuelEfficiencyLedger } from '@/components/fuel-log/FuelEfficiencyLedger'
import { useAllFuelLogs } from '@/lib/hooks/useAllFuelLogs'
import { FUEL_LOG_PERIOD_OPTIONS } from '@/lib/statics'
import styles from './FuelLedgerSection.module.css'

type SortKey = 'refueledAt' | 'mileage' | 'fuelEfficiency'

const SORT_ITEMS: { key: SortKey; label: string }[] = [
  { key: 'refueledAt', label: '日付' },
  { key: 'mileage', label: 'ODO' },
  { key: 'fuelEfficiency', label: '燃費' },
]

/** 台帳の期間フィルタ */
type LedgerPeriod = FuelLogPeriod | 'all'

// 「全期間」は台帳固有の選択肢のため先頭に追加し、それ以外は愛車カルテ
// （`BikeCarteControls`）と共通の `FUEL_LOG_PERIOD_OPTIONS` を単一の情報源にする
const PERIOD_OPTIONS: SelectOption[] = [
  { value: 'all', label: '全期間' },
  ...FUEL_LOG_PERIOD_OPTIONS,
]

type Props = {
  bikeId: string
  /** 給油履歴の全件（絞り込み前） */
  allFuelLogs: readonly ApiResponseFuelLogDetail[]
  overallAverage: number | null
  onEdit: (fuelLogId: string) => void
}

/**
 * 給油の台帳（全期間）
 *
 * @remarks
 * キーワードと期間の絞り込みは給油履歴一覧APIで、並べ替えはクライアント側で行う
 * （燃費は都度算出する値のため、APIの `sort-by` が対応していない）。
 */
export function FuelLedgerSection({
  bikeId,
  allFuelLogs,
  overallAverage,
  onEdit,
}: Props) {
  const [sortBy, setSortBy] = useState<SortKey>('refueledAt')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc')
  const [keyword, setKeyword] = useState('')
  const [period, setPeriod] = useState<LedgerPeriod>('all')

  const { data, isLoading, error } = useAllFuelLogs(bikeId, {
    period: period === 'all' ? undefined : period,
    keyword,
  })

  const sorted = useMemo(() => {
    const logs = data ?? []
    const copy = [...logs]
    const initial = estimateInitialFuelEfficiency(allFuelLogs)
    const getShownEfficiency = (log: ApiResponseFuelLogDetail) =>
      log.fuelEfficiency ??
      (log.fuelLogId === initial?.fuelLogId ? initial.fuelEfficiency : null)

    copy.sort((a, b) => {
      if (sortBy === 'fuelEfficiency') {
        const av = getShownEfficiency(a)
        const bv = getShownEfficiency(b)
        // 燃費を表示できない給油（継ぎ足しなど）は並べ替え方向によらず常に末尾へ
        if (av === null && bv === null) return 0
        if (av === null) return 1
        if (bv === null) return -1
        return sortOrder === 'asc' ? av - bv : bv - av
      }

      const av =
        sortBy === 'refueledAt' ? new Date(a.refueledAt).getTime() : a.mileage
      const bv =
        sortBy === 'refueledAt' ? new Date(b.refueledAt).getTime() : b.mileage
      return sortOrder === 'asc' ? av - bv : bv - av
    })

    return copy
  }, [data, allFuelLogs, sortBy, sortOrder])

  const handleSortClick = (key: SortKey) => {
    if (sortBy === key) {
      setSortOrder((order) => (order === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortBy(key)
      setSortOrder('desc')
    }
  }

  return (
    <section className={styles.section} data-testid="fuel-ledger-section">
      <div className={styles.toolbar}>
        <div className={styles.filters}>
          <KeywordSearchBar
            placeholder="メモ・ツーリング名で検索"
            onSearch={setKeyword}
            testId="fuel-ledger-search"
          />
          <div className={styles.periodSelect}>
            <Select
              id="fuel-ledger-period"
              aria-label="期間"
              options={PERIOD_OPTIONS}
              value={period}
              onChange={(event) =>
                setPeriod(event.target.value as LedgerPeriod)
              }
            />
          </div>
        </div>

        <div className={styles.sortRow} role="group" aria-label="並べ替え">
          {SORT_ITEMS.map((item) => (
            <Button
              key={item.key}
              type="button"
              variant="quiet"
              size="sm"
              pill
              aria-pressed={sortBy === item.key}
              onClick={() => handleSortClick(item.key)}
            >
              {item.label}
              {sortBy === item.key ? (sortOrder === 'asc' ? ' ▲' : ' ▼') : ''}
            </Button>
          ))}
        </div>
      </div>

      {isLoading && !data ? (
        <p className={styles.loading}>読み込み中...</p>
      ) : error ? (
        <p className={styles.loading}>給油履歴の取得に失敗しました</p>
      ) : sorted.length === 0 ? (
        <p className={styles.loading}>該当する給油履歴が見つかりませんでした</p>
      ) : (
        <>
          <p className={styles.count}>{sorted.length}件</p>
          <FuelEfficiencyLedger
            fuelLogs={sorted}
            allFuelLogs={allFuelLogs}
            overallAverage={overallAverage}
            showYearAndOdometer
            onEdit={onEdit}
          />
        </>
      )}
    </section>
  )
}
