import type { ParkingPlaceKind } from '@repo/shared-types'

export type ParkingLocation = { lat: number; lng: number }

export type ParkingFilters = {
  fitOnly: boolean
  covered: boolean
  allDay: boolean
  groundLock: boolean
  noReservation: boolean
}

export type ParkingSearchState = {
  kind: ParkingPlaceKind
  view: 'map' | 'list'
  filters: ParkingFilters
  /** 検索の中心と半径。まだ検索していなければ null */
  origin: { center: ParkingLocation; radius: number } | null
}

export const INITIAL_PARKING_SEARCH_STATE: ParkingSearchState = {
  kind: 'PARKING',
  view: 'map',
  filters: {
    fitOnly: true,
    covered: false,
    allDay: false,
    groundLock: false,
    noReservation: false,
  },
  origin: null,
}

/**
 * 詳細・登録から検索に戻ったときに、同じ場所・条件で表示し直すための状態
 *
 * @remarks
 * 位置をURLや端末の保存領域に残さないよう、メモリにだけ持つ（再読み込みで消える）。
 */
let savedState: ParkingSearchState | null = null

export const getSavedParkingSearchState = (): ParkingSearchState | null =>
  savedState

export const saveParkingSearchState = (state: ParkingSearchState): void => {
  savedState = state
}
