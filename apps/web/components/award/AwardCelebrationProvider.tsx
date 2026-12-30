'use client'

import { useEffect, useMemo, useState } from 'react'
import type { ApiResponseUnlockedAward } from '@repo/shared-types'
import { useGuideTour } from '@/components/guideTour/GuideTourProvider'
import { trackEvent } from '@/lib/analytics'
import { apiPost } from '@/lib/api/client'
import { mutateAwards } from '@/lib/api/mutateAwards'
import { useUnseenAwards } from '@/lib/hooks/useAwards'
import { type AwardCelebration, AwardUnlockModal } from './AwardUnlockModal'
import { splitAwardSeenIds } from './splitAwardSeenIds'

type Props = {
  children: React.ReactNode
}

/**
 * 未確認のバッジを演出の順番に並べる
 *
 * @remarks
 * これまでの記録で獲得したバッジ（初回判定分）は1枚のまとめにして先に見せ、
 * 記録したときに獲得したバッジは1つずつ見せる。
 */
export function buildAwardCelebrations(
  awards: readonly ApiResponseUnlockedAward[]
): AwardCelebration[] {
  const retroactive = awards.filter((a) => a.isRetroactive)
  const singles = awards.filter((a) => !a.isRetroactive)
  return [
    ...(retroactive.length > 0
      ? [{ kind: 'retroactive' as const, awards: retroactive }]
      : []),
    ...singles.map((award) => ({ kind: 'single' as const, award })),
  ]
}

function getAwards(celebration: AwardCelebration): ApiResponseUnlockedAward[] {
  return celebration.kind === 'single'
    ? [celebration.award]
    : celebration.awards
}

function getAwardIds(celebration: AwardCelebration): string[] {
  return getAwards(celebration).map((a) => a.userAwardId)
}

function trackAwardUnlocks(awards: readonly ApiResponseUnlockedAward[]): void {
  awards.forEach((award) => {
    trackEvent('award_unlock', {
      category: award.category,
      scope: award.scope,
      tier: award.tier,
      is_retroactive: award.isRetroactive,
    })
  })
}

/**
 * バッジを獲得したときに獲得の演出を出すプロバイダ
 *
 * @remarks
 * 未確認のバッジ（`/api/v1/awards/unseen`）を購読し、あれば順番にモーダルで見せる。
 * 記録の保存後に `mutateAwards()` を呼ぶと取り直され、獲得していれば演出が出る。
 * 続けて獲得したときは、残りの演出をまとめてスキップできる。
 * 閉じたバッジとスキップしたバッジは確認済みとして記録する。記録に失敗しても同じ画面では二度見せない。
 * 使い方の案内とは重ねて出さず、先に出ている方を優先する。
 * 案内の表示中は案内が閉じてから見せ、演出の表示中は案内を待たせる。
 * `GuideTourProvider` の配下に置くこと。
 */
export function AwardCelebrationProvider({ children }: Props) {
  const { data } = useUnseenAwards()
  const { isTourActive, setTourBlocked } = useGuideTour()
  const [closedIds, setClosedIds] = useState<ReadonlySet<string>>(
    () => new Set()
  )

  const celebrations = useMemo(
    () =>
      buildAwardCelebrations(
        (data?.awards ?? []).filter((a) => !closedIds.has(a.userAwardId))
      ),
    [data, closedIds]
  )
  const current = isTourActive ? null : (celebrations[0] ?? null)
  const currentKey = current ? getAwardIds(current).join(',') : null
  const isShowing = current !== null

  useEffect(() => {
    setTourBlocked(isShowing)
  }, [isShowing, setTourBlocked])

  useEffect(() => {
    return () => setTourBlocked(false)
  }, [setTourBlocked])

  // biome-ignore lint/correctness/useExhaustiveDependencies: 同じ演出を出している間は送り直さない
  useEffect(() => {
    if (!current) return
    trackAwardUnlocks(getAwards(current))
  }, [currentKey])

  /** この後に控えている演出のバッジ */
  const remainingAwards = celebrations.slice(1).flatMap(getAwards)

  /**
   * 演出を閉じ、バッジを確認済みにする
   *
   * @param ids - 閉じるバッジ
   * @param isLast - この後に演出が残らないか
   */
  const closeAwards = async (ids: readonly string[], isLast: boolean) => {
    setClosedIds((prev) => new Set([...prev, ...ids]))
    for (const chunk of splitAwardSeenIds(ids)) {
      await apiPost('/api/v1/awards/seen', { userAwardIds: chunk }).catch(
        () => {}
      )
    }
    if (isLast) {
      await mutateAwards()
    }
  }

  const handleClose = async () => {
    if (!current) return
    await closeAwards(getAwardIds(current), celebrations.length === 1)
  }

  const handleSkipRemaining = async () => {
    // 演出を見せないバッジも、獲得したことは計測に残す
    trackAwardUnlocks(remainingAwards)
    await closeAwards(celebrations.flatMap(getAwardIds), true)
  }

  return (
    <>
      {children}
      {current && (
        <AwardUnlockModal
          key={currentKey}
          celebration={current}
          remainingCount={remainingAwards.length}
          onClose={handleClose}
          onSkipRemaining={handleSkipRemaining}
        />
      )}
    </>
  )
}
