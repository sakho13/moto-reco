'use client'

import { getBikeDisplayName } from '@repo/shared-utils'
import { useActiveBike } from './useActiveBike'

type ParkingBike = {
  myUserBikeId: string
  name: string
  displacement: number
}

/**
 * 「置けるかどうか」の判定に使う愛車（アクティブ車両）を返すフック
 *
 * @remarks
 * 愛車がない、または排気量が未登録のときは `bike` が null になり、判定をしない。
 */
export function useParkingBike(): {
  bike: ParkingBike | null
  isReady: boolean
  hasBike: boolean
} {
  const { activeBike, isLoading } = useActiveBike()
  const bike =
    activeBike && activeBike.displacement > 0
      ? {
          myUserBikeId: activeBike.myUserBikeId,
          name: getBikeDisplayName(activeBike),
          displacement: activeBike.displacement,
        }
      : null
  return { bike, isReady: !isLoading, hasBike: activeBike !== null }
}
