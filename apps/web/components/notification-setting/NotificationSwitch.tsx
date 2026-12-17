'use client'

import styles from './NotificationSwitch.module.css'

type NotificationSwitchProps = {
  /** スイッチのラベル（例: アプリ内で知らせる） */
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  disabled: boolean
  /** 補足説明の要素ID */
  describedBy?: string
}

/**
 * 通知のオン・オフを切り替えるスイッチ
 *
 * @remarks
 * オンでランプが点く。右端にオン・オフの状態を文字でも出す。
 */
export function NotificationSwitch({
  label,
  checked,
  onChange,
  disabled,
  describedBy,
}: NotificationSwitchProps) {
  return (
    <div className={styles.row}>
      <label className={styles.lamp}>
        <input
          type="checkbox"
          role="switch"
          className={styles.input}
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          disabled={disabled}
          aria-describedby={describedBy}
        />
        <span className={styles.bulb} aria-hidden="true" />
        {label}
      </label>
      <span
        className={`${styles.state} ${checked ? styles.stateOn : ''}`}
        aria-hidden="true"
      >
        {checked ? 'オン' : 'オフ'}
      </span>
    </div>
  )
}
