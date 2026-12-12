/**
 * 使い方の案内で指し示す要素に付ける `data-guide-tour` 属性の値
 */
export const GUIDE_TOUR_TARGET = {
  REGISTER_BIKE: 'register-bike',
  RECORD_BUTTON_NAV: 'record-button-nav',
  RECORD_BUTTON_SIDEBAR: 'record-button-sidebar',
  START_TOURING: 'start-touring',
  WRITE_MAINTENANCE: 'write-maintenance',
  MY_BIKE_NAV: 'my-bike-nav',
  MY_BIKE_SIDEBAR: 'my-bike-sidebar',
  BIKE_MAINTENANCE_LINK: 'bike-maintenance-link',
  REGISTER_MAINTENANCE: 'register-maintenance',
} as const

export type GuideTourTarget =
  (typeof GUIDE_TOUR_TARGET)[keyof typeof GUIDE_TOUR_TARGET]

/**
 * 案内で指し示す要素のセレクターを返す
 */
export function toGuideTourSelector(target: GuideTourTarget): string {
  return `[data-guide-tour="${target}"]`
}
