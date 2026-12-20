'use client'

import { BellButton } from '@/components/notification/BellButton'
import { ThemeToggleButton } from '@/components/ThemeToggleButton'
import { BikeSwitcher } from './BikeSwitcher'
import { BreadcrumbNav } from './BreadcrumbNav'
import styles from './MobileHeader.module.css'
import { SettingsButton } from './SettingsButton'

export function MobileHeader() {
  return (
    <header className={styles.header} aria-label="モバイルヘッダー">
      <BreadcrumbNav />
      <div className={styles.actions}>
        <BikeSwitcher />
        <BellButton />
        <ThemeToggleButton iconOnly />
        <SettingsButton />
      </div>
    </header>
  )
}
