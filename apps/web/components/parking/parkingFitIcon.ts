import type { ParkingFit } from '@repo/shared-types'

/** 判定がないときは「P」の印にする */
export type ParkingPinVariant = ParkingFit | 'NONE'

/** 色だけに頼らず見分けられるよう、判定ごとに形を変える（34×32 の座標） */
export const FIT_ICON_PATHS: Record<ParkingPinVariant, string> = {
  PARKED: 'M10 16.5l5 5 9-11',
  LIKELY: 'M9 18c2.5-5 5.5-5 8-2s5.5 3 8-2',
  NOT_FIT: 'M11 10l12 12M23 10L11 22',
  UNKNOWN: 'M12.5 12.5a4.5 4.5 0 1 1 6.5 4c-1.5.8-2 1.5-2 3M17 24v.1',
  NONE: 'M13.5 23V9.5h4.5a4 4 0 0 1 0 8h-4.5',
}
