'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import styles from './NavigationButton.module.css'
import { UnusedFeatureBadge } from '@/components/guideTour/UnusedFeatureBadge'
import type { GuideTourTarget } from '@/lib/guideTour/guideTourTargets'

interface NavigationButtonProps {
  href: string
  label: string
  icon: React.ComponentType
  showLabel?: boolean
  /**
   * 表示バリアント
   * - `tab`: モバイル下部ナビの縦積みタブ（既定）
   * - `rail`: デスクトップサイドバーの横積みインデックス行
   */
  variant?: 'tab' | 'rail'
  /** 使い方の案内で指し示すときの目印 */
  guideTourTarget?: GuideTourTarget
  /** 未使用の機能の印を出すか */
  showUnusedBadge?: boolean
  /** 未使用の機能の印を PC幅（1024px〜）では出さない */
  hideUnusedBadgeOnDesktop?: boolean
}

export function NavigationButton({
  href,
  label,
  icon: Icon,
  showLabel = false,
  variant = 'tab',
  guideTourTarget,
  showUnusedBadge = false,
  hideUnusedBadgeOnDesktop = false,
}: NavigationButtonProps) {
  const pathname = usePathname()
  const isActive = pathname === href || pathname.startsWith(href + '/')

  return (
    <Link
      href={href}
      className={`${styles.navButton} ${variant === 'rail' ? styles.rail : ''} ${isActive ? styles.active : ''} ${showLabel ? styles.withLabel : ''}`}
      aria-label={label}
      aria-current={isActive ? 'page' : undefined}
      title={label}
      data-guide-tour={guideTourTarget}
    >
      <Icon />
      {showLabel && <span className={styles.label}>{label}</span>}
      {showUnusedBadge && (
        <UnusedFeatureBadge hideOnDesktop={hideUnusedBadgeOnDesktop} />
      )}
    </Link>
  )
}
