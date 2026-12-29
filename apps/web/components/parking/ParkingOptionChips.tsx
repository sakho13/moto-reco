import { useId } from 'react'
import { Button } from '@repo/ui/button'
import styles from './ParkingOptionChips.module.css'
import type { ParkingOption } from './parkingLabels'

type Props<T> = {
  label: string
  options: ParkingOption<T>[]
  selected: readonly T[]
  onToggle: (value: T) => void
  disabled?: boolean
}

/**
 * 選択肢をチップで並べる入力欄
 *
 * @remarks
 * 選べる数は呼び出し側が `selected` で決める。選択中のチップを押すと選択を外せる。
 */
export function ParkingOptionChips<T extends string | boolean>({
  label,
  options,
  selected,
  onToggle,
  disabled = false,
}: Props<T>) {
  const labelId = useId()
  return (
    <div role="group" aria-labelledby={labelId}>
      <p id={labelId} className={styles.label}>
        {label}
      </p>
      <div className={styles.chips}>
        {options.map((option) => (
          <Button
            key={String(option.value)}
            type="button"
            variant="quiet"
            size="sm"
            pill
            className={styles.chip}
            aria-pressed={selected.includes(option.value)}
            onClick={() => onToggle(option.value)}
            disabled={disabled}
          >
            {option.label}
          </Button>
        ))}
      </div>
    </div>
  )
}
