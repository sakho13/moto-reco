'use client'

import type { ReactNode } from 'react'
import { Button } from '@repo/ui/button'
import styles from './IntervalDial.module.css'

type IntervalDialProps = {
  id: string
  /** 入力欄のラベル（例: 走行距離の間隔（km）） */
  label: string
  /** メーターの右に添える単位（例: km） */
  unit: string
  /** 入力中の文字列。空欄は「目安なし」 */
  value: string
  onChange: (value: string) => void
  step: number
  min: number
  max: number
  /** 空欄のときに − / ＋ で入れる値 */
  startValue: number
  /** − / ＋ の読み上げに使う1段の量（例: 500km） */
  stepLabel: string
  /** よく使う値の候補 */
  presets: readonly number[]
  formatPreset: (value: number) => string
  /** 候補の並びの読み上げ名 */
  presetsLabel: string
  /** 「目安なし」ボタンの読み上げ名。省略すると「目安なし」を出さない */
  clearLabel?: string
  error?: string
  disabled: boolean
  /** メーターの幅。6桁まで入る wide と3桁まで入る narrow */
  width: 'wide' | 'narrow'
  /** メーターの行の右端に添える内容 */
  aside?: ReactNode
  /** 候補の下に置く内容 */
  children?: ReactNode
}

const toNumber = (value: string): number | null => {
  if (value.trim() === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

/**
 * 点検間隔・通知のタイミングの入力ダイヤル
 *
 * @remarks
 * メーター風の数値入力に、`step` 刻みで増減する − / ＋ と、
 * よく使う値の候補（`clearLabel` があれば「目安なし」も）を添える。
 * − / ＋ と入力欄での ↑ / ↓ キーは `step` の倍数に揃え、`min`〜`max` の範囲に収める。
 */
export function IntervalDial({
  id,
  label,
  unit,
  value,
  onChange,
  step,
  min,
  max,
  startValue,
  stepLabel,
  presets,
  formatPreset,
  presetsLabel,
  clearLabel,
  error,
  disabled,
  width,
  aside,
  children,
}: IntervalDialProps) {
  const current = toNumber(value)
  const errorId = `${id}-error`

  const stepBy = (direction: 1 | -1) => {
    if (current === null) {
      onChange(String(startValue))
      return
    }
    const snapped =
      direction === 1
        ? Math.floor(current / step) * step + step
        : Math.ceil(current / step) * step - step
    onChange(String(Math.min(max, Math.max(min, snapped))))
  }

  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <div className={styles.dial}>
        <Button
          type="button"
          variant="cloud"
          size="icon"
          className={styles.stepButton}
          aria-label={`${stepLabel}減らす`}
          onClick={() => stepBy(-1)}
          disabled={disabled || (current !== null && current <= min)}
        >
          −
        </Button>
        <span className={styles.meter}>
          <input
            id={id}
            type="number"
            inputMode="numeric"
            className={`${styles.meterInput} ${width === 'wide' ? styles.meterWide : styles.meterNarrow}`}
            value={value}
            placeholder="—"
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
              event.preventDefault()
              stepBy(event.key === 'ArrowUp' ? 1 : -1)
            }}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            disabled={disabled}
          />
          <span className={styles.unit}>{unit}</span>
        </span>
        <Button
          type="button"
          variant="cloud"
          size="icon"
          className={styles.stepButton}
          aria-label={`${stepLabel}増やす`}
          onClick={() => stepBy(1)}
          disabled={disabled || (current !== null && current >= max)}
        >
          ＋
        </Button>
        {aside && <span className={styles.aside}>{aside}</span>}
      </div>

      <div className={styles.chips} role="group" aria-label={presetsLabel}>
        {presets.map((preset) => (
          <button
            key={preset}
            type="button"
            className={styles.chip}
            aria-pressed={current === preset}
            onClick={() => onChange(String(preset))}
            disabled={disabled}
          >
            {formatPreset(preset)}
          </button>
        ))}
        {clearLabel && (
          <button
            type="button"
            className={styles.chip}
            aria-label={clearLabel}
            aria-pressed={value.trim() === ''}
            onClick={() => onChange('')}
            disabled={disabled}
          >
            目安なし
          </button>
        )}
      </div>

      {error && (
        <p id={errorId} className={styles.error} role="alert">
          {error}
        </p>
      )}

      {children}
    </div>
  )
}
