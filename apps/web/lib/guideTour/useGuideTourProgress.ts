'use client'

import { useMemo } from 'react'
import {
  getGuideTourProgress,
  isUnusedFeature,
  type GuideTourFeature,
  type GuideTourProgress,
} from './guideTourProgress'
import { useActiveBike } from '@/lib/hooks/useActiveBike'

type UseGuideTourProgressResult = {
  progress: GuideTourProgress
  /** バイク一覧を取得し終え、進み具合が確定しているか */
  isReady: boolean
}

/**
 * 使い方の案内の進み具合を、バイク一覧の記録件数から求める
 */
export function useGuideTourProgress(): UseGuideTourProgressResult {
  const { bikes, isLoading, error } = useActiveBike()
  const progress = useMemo(() => getGuideTourProgress(bikes), [bikes])

  return { progress, isReady: !isLoading && !error }
}

/**
 * 未使用バッジを出す機能かどうかを返す
 *
 * @remarks
 * バイク一覧の取得中や取得に失敗したときは `false` を返す。
 */
export function useIsUnusedFeature(feature: GuideTourFeature): boolean {
  const { progress, isReady } = useGuideTourProgress()
  return isReady && isUnusedFeature(progress, feature)
}
