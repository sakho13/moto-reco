'use client'

import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import useSWR from 'swr'
import type {
  ApiResponseUserGoodsList,
  SuccessResponse,
} from '@repo/shared-types'
import { UnusedFeatureBadge } from '@/components/guideTour/UnusedFeatureBadge'
import { FuelIcon } from '@/components/icons/FuelIcon'
import { GoodsIcon } from '@/components/icons/GoodsIcon'
import { ShieldIcon } from '@/components/icons/ShieldIcon'
import { TouringIcon } from '@/components/icons/TouringIcon'
import { WrenchIcon } from '@/components/icons/WrenchIcon'
import { authenticatedFetch } from '@/lib/api/client'
import {
  GUIDE_TOUR_TARGET,
  type GuideTourTarget,
} from '@/lib/guideTour/guideTourTargets'
import { useIsUnusedFeature } from '@/lib/guideTour/useGuideTourProgress'
import { useInsurances } from '@/lib/hooks/useInsurances'
import { useMaintenanceLogCount } from '@/lib/hooks/useMaintenanceLogCount'
import { formatRecordCount } from '@/lib/recordCount'
import styles from './BikeRecordLinks.module.css'

// 一覧APIは総件数を返さないため、上限いっぱい（100件）まで取得して件数の
// 近似値とする。`AttachedGoodsSection` / メンテナンス履歴画面の「項目別ビュー」で
// 使われているのと同じ回避策（新しいAPIは追加しない）
const COUNT_FETCH_SIZE = 100

type RecordLinkItem = {
  href: string
  icon: React.ReactNode
  label: string
  count: string
  guideTourTarget?: GuideTourTarget
  showUnusedBadge?: boolean
}

type Props = {
  bikeId: string
  fuelLogCount: number
  touringCount: number
  isAdmin: boolean
}

function useGoodsCount(bikeId: string, enabled: boolean): number | undefined {
  const { data } = useSWR(
    enabled
      ? `/api/v1/user-goods?myUserBikeId=${bikeId}&per-size=${COUNT_FETCH_SIZE}&page=1`
      : null,
    async (url: string) => {
      const response = await authenticatedFetch(url, { method: 'GET' })
      if (!response.ok) throw new Error('failed')
      const json =
        (await response.json()) as SuccessResponse<ApiResponseUserGoodsList>
      return json.data.length
    }
  )
  return data
}

/**
 * 記録へのリンク（Issue #575「04 画面案」d）
 *
 * @remarks
 * 説明文つきのナビゲーションカード3枚をやめ、件数付きの行リストにする。
 * 写真は出さない（BikePhotosCardは管理者のみ現状維持のまま、この行リストには含めない）。
 */
export function BikeRecordLinks({
  bikeId,
  fuelLogCount,
  touringCount,
  isAdmin,
}: Props) {
  const maintenanceLogCount = useMaintenanceLogCount(bikeId)
  const goodsCount = useGoodsCount(bikeId, isAdmin)
  const isMaintenanceUnused = useIsUnusedFeature('maintenance')
  const { data: insuranceData } = useInsurances(bikeId)

  const items: RecordLinkItem[] = [
    {
      href: `/app/my-bike/${bikeId}/fuel-logs`,
      icon: <FuelIcon />,
      label: '給油履歴',
      count: formatRecordCount(fuelLogCount),
    },
    {
      href: `/app/my-bike/${bikeId}/tourings`,
      icon: <TouringIcon />,
      label: 'ツーリング',
      count: formatRecordCount(touringCount),
    },
    {
      href: `/app/my-bike/${bikeId}/maintenance-logs`,
      icon: <WrenchIcon />,
      label: 'メンテナンス',
      count: formatRecordCount(maintenanceLogCount),
      guideTourTarget: GUIDE_TOUR_TARGET.BIKE_MAINTENANCE_LINK,
      showUnusedBadge: isMaintenanceUnused,
    },
    {
      href: `/app/my-bike/${bikeId}/insurances`,
      icon: <ShieldIcon />,
      label: '保険',
      count: formatRecordCount(insuranceData?.insurances.length),
    },
    ...(isAdmin
      ? [
          {
            href: `/app/my-bike/${bikeId}/goods`,
            icon: <GoodsIcon />,
            label: 'グッズ',
            count: formatRecordCount(goodsCount),
          },
        ]
      : []),
  ]

  return (
    <nav className={styles.list} data-testid="bike-record-links">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={styles.row}
          data-guide-tour={item.guideTourTarget}
        >
          <span className={styles.icon}>{item.icon}</span>
          <span className={styles.label}>{item.label}</span>
          {item.showUnusedBadge && <UnusedFeatureBadge placement="inline" />}
          <span className={styles.count}>{item.count}</span>
          <ChevronRight
            className={styles.chevron}
            size={18}
            strokeWidth={2}
            aria-hidden="true"
          />
        </Link>
      ))}
    </nav>
  )
}
