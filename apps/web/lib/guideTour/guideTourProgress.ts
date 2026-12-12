/** 使い方の案内で、利用を促す機能 */
export type GuideTourFeature = 'fuel' | 'touring' | 'maintenance'

/** 使い方の案内のステップ */
export type GuideTourStepId = 'register-bike' | GuideTourFeature

/** 案内の流し方。`pending` は未使用の機能だけ、`replay` は全機能を流す */
export type GuideTourMode = 'pending' | 'replay'

/** 記録件数（バイク一覧 API の1台分から必要な項目だけを取り出したもの） */
type BikeRecordCounts = {
  fuelLogCount: number
  touringCount: number
  maintenanceLogCount: number
}

/** 使い方の案内の進み具合 */
export type GuideTourProgress = {
  hasBike: boolean
  usedFeatures: Readonly<Record<GuideTourFeature, boolean>>
}

/** 案内する機能の順序 */
export const GUIDE_TOUR_FEATURES: readonly GuideTourFeature[] = [
  'fuel',
  'touring',
  'maintenance',
]

/**
 * 全バイクの記録件数から、使い方の案内の進み具合を求める
 */
export function getGuideTourProgress(
  bikes: readonly BikeRecordCounts[]
): GuideTourProgress {
  const total = bikes.reduce(
    (sum, bike) => ({
      fuel: sum.fuel + bike.fuelLogCount,
      touring: sum.touring + bike.touringCount,
      maintenance: sum.maintenance + bike.maintenanceLogCount,
    }),
    { fuel: 0, touring: 0, maintenance: 0 }
  )

  return {
    hasBike: bikes.length > 0,
    usedFeatures: {
      fuel: total.fuel > 0,
      touring: total.touring > 0,
      maintenance: total.maintenance > 0,
    },
  }
}

/**
 * 未使用バッジを出す機能かどうかを判定する
 *
 * @remarks
 * バイクが未登録のときは、どの機能も記録できないため出さない。
 */
export function isUnusedFeature(
  progress: GuideTourProgress,
  feature: GuideTourFeature
): boolean {
  return progress.hasBike && !progress.usedFeatures[feature]
}

/**
 * 給油・ツーリング・整備をすべて1回以上記録したかを判定する
 */
export function isGuideTourCompleted(progress: GuideTourProgress): boolean {
  return GUIDE_TOUR_FEATURES.every((feature) => progress.usedFeatures[feature])
}

/**
 * 案内で流すステップを求める
 *
 * @remarks
 * バイクが未登録のときは、バイク登録のステップだけを返す。
 */
export function getGuideTourStepIds(
  progress: GuideTourProgress,
  mode: GuideTourMode
): GuideTourStepId[] {
  if (!progress.hasBike) return ['register-bike']

  if (mode === 'replay') return [...GUIDE_TOUR_FEATURES]

  return GUIDE_TOUR_FEATURES.filter(
    (feature) => !progress.usedFeatures[feature]
  )
}
