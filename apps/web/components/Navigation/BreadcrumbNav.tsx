'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useAuth } from '@/lib/hooks/useAuth'
import styles from './BreadcrumbNav.module.css'

type BreadcrumbItem = {
  label: string
  href?: string
}

function buildBreadcrumbs(
  pathname: string,
  isGuest: boolean
): BreadcrumbItem[] {
  const segments = pathname.split('/').filter(Boolean)

  if (pathname === '/app/home') {
    return [{ label: 'ホーム' }]
  }

  const items: BreadcrumbItem[] = []

  if (segments[1] === 'my-bike') {
    const bikeId = segments[2]
    const detailHref = bikeId ? `/app/my-bike/${bikeId}` : undefined
    // 愛車の詳細は一覧を廃して直行するため、詳細ページ自体は
    // 「愛車」の単一階層で表す（「バイク詳細」という別階層は作らない）
    const isDetailPage = segments.length === 3

    if (segments[3] === 'edit') {
      items.push({ label: '愛車', href: detailHref })
      items.push({ label: '編集' })
      return items
    }

    if (segments[3] === 'fuel-logs') {
      items.push({ label: '愛車', href: detailHref })
      items.push({
        label: '給油履歴',
        href: `/app/my-bike/${bikeId}/fuel-logs`,
      })
      if (segments[4] === 'register') {
        items.push({ label: '登録' })
      } else if (segments[5] === 'edit') {
        items.push({ label: '編集' })
      }
      return items
    }

    if (segments[3] === 'goods') {
      items.push({ label: '愛車', href: detailHref })
      // 愛車カルテの行リンク（`BikeRecordLinks`）・グローバルの `/app/goods`
      // パンくず（後述）と同じ「グッズ」に統一する（以前は「取り付けアクセサリ」
      // という別名だった）
      items.push({ label: 'グッズ' })
      return items
    }

    if (segments[3] === 'insurances') {
      items.push({ label: '愛車', href: detailHref })
      items.push({ label: '保険' })
      return items
    }

    if (segments[3] === 'maintenance-logs') {
      items.push({ label: '愛車', href: detailHref })
      items.push({ label: 'メンテナンス履歴' })
      return items
    }

    if (segments[3] === 'touring-plans') {
      items.push({ label: '愛車', href: detailHref })
      items.push({
        label: 'ツーリングプラン一覧',
        href: `/app/my-bike/${bikeId}/touring-plans`,
      })
      // 子階層は「給油履歴 / 登録 / 編集」と同じく接頭辞を繰り返さない
      // （以前は「ツーリングプラン登録」のように親と同じ名詞を重ねていた）
      if (segments[4] === 'register') {
        items.push({ label: '登録' })
      } else if (segments[4]) {
        items.push({ label: '詳細' })
      }
      return items
    }

    if (segments[3] === 'tourings') {
      items.push({ label: '愛車', href: detailHref })
      items.push({
        label: 'ツーリング一覧',
        href: `/app/my-bike/${bikeId}/tourings`,
      })
      // 子階層は「給油履歴 / 登録 / 編集」と同じく接頭辞を繰り返さない
      // （以前は「ツーリング登録」のように親と同じ名詞を重ねていた）
      if (segments[4] === 'register') {
        items.push({ label: '登録' })
      } else if (segments[4]) {
        items.push({ label: '詳細' })
      }
      return items
    }

    items.push({ label: '愛車', href: isDetailPage ? undefined : detailHref })
    return items
  }

  if (segments[1] === 'history') {
    items.push({ label: 'ヒストリー' })
    return items
  }

  if (segments[1] === 'goods') {
    items.push({ label: 'グッズ', href: '/app/goods' })

    if (segments[2] === 'catalog') {
      items.push({ label: 'グッズ登録' })
      return items
    }

    if (segments.length === 2) {
      items[items.length - 1] = { label: 'グッズ' }
    }

    return items
  }

  if (segments[1] === 'photos') {
    items.push({ label: 'フォト' })
    return items
  }

  if (segments[1] === 'bike' && segments[2] === 'register') {
    items.push({ label: 'バイク登録' })
    return items
  }

  if (segments[1] === 'profile') {
    items.push({ label: 'プロフィール', href: '/app/profile' })

    if (segments[2] === 'account') {
      items.push({ label: isGuest ? '認証情報' : '認証情報・退会' })
    } else if (segments[2] === 'plan') {
      items.push({ label: 'プラン' })
    } else if (segments[2] === 'notifications') {
      items.push({ label: '通知設定' })
    }

    return items
  }

  if (segments[1] === 'notifications') {
    items.push({ label: '通知' })
    return items
  }

  if (segments[1] === 'parking') {
    if (!segments[2]) return [{ label: '駐車場' }]
    items.push({ label: '駐車場', href: '/app/parking' })
    items.push({ label: segments[2] === 'new' ? '登録' : '詳細' })
    return items
  }

  return [{ label: 'ページ' }]
}

export function BreadcrumbNav() {
  const pathname = usePathname()
  const { isGuest } = useAuth()

  if (!pathname.startsWith('/app')) {
    return null
  }

  const breadcrumbs = buildBreadcrumbs(pathname, isGuest)

  return (
    <nav className={styles.wrapper} aria-label="パンくず">
      <ol className={styles.list}>
        {breadcrumbs.map((item, index) => {
          const isLast = index === breadcrumbs.length - 1

          return (
            <li key={`${item.label}-${index}`} className={styles.item}>
              {item.href && !isLast ? (
                <Link
                  href={item.href}
                  className={`${styles.label} ${styles.link}`}
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  className={styles.label}
                  aria-current={isLast ? 'page' : undefined}
                >
                  {item.label}
                </span>
              )}
              {!isLast && <span className={styles.separator}>/</span>}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
