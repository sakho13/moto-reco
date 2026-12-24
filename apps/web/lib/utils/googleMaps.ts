import type { TouringPlanRouteType } from '@repo/shared-types'

type GeoPoint = { lat: number; lng: number }

/**
 * 複数地点を経由するGoogleマップ経路URLを生成する。
 * 地点が1つのみの場合は場所検索URLを返す。
 */
export function buildGoogleMapsRouteUrl(points: GeoPoint[]): string | null {
  const first = points[0]
  const last = points[points.length - 1]
  if (!first) return null
  if (points.length === 1) {
    return `https://www.google.com/maps/search/?api=1&query=${first.lat},${first.lng}`
  }
  if (!last) return null
  const origin = `${first.lat},${first.lng}`
  const destination = `${last.lat},${last.lng}`
  const waypoints = points
    .slice(1, -1)
    .map((p) => `${p.lat},${p.lng}`)
    .join('|')
  const base = `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}`
  return waypoints ? `${base}&waypoints=${encodeURIComponent(waypoints)}` : base
}

/**
 * 現在地から目的地までのGoogleマップ経路URLを生成する。
 *
 * @remarks
 * 出発地は渡さない（利用者の位置をURLに載せず、Googleマップ側の現在地に任せる）。
 */
export function buildGoogleMapsDestinationUrl(destination: GeoPoint): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${destination.lat},${destination.lng}`
}

/**
 * 2地点間のGoogleマップ経路URLを生成する。
 *
 * @param from - 出発地点
 * @param to - 到着地点
 * @param routeType - 経路種別。`'GENERAL'`（下道）の場合のみ
 * `avoid=highways,tolls` を付与し、高速・有料道路を避ける経路にする。
 * `'HIGHWAY'` / `'MIXED'` / `null` / `undefined` の場合は付与しない。
 */
export function buildGoogleMapsTwoPointUrl(
  from: GeoPoint,
  to: GeoPoint,
  routeType?: TouringPlanRouteType | null
): string {
  const base = `https://www.google.com/maps/dir/?api=1&origin=${from.lat},${from.lng}&destination=${to.lat},${to.lng}`
  return routeType === 'GENERAL' ? `${base}&avoid=highways,tolls` : base
}

/**
 * 出発・到着の2時刻から移動時間（分）を算出する。
 *
 * @remarks
 * いずれかが未設定、または到着が出発以前の場合は `null` を返す。
 */
export function calcTravelMinutes(
  departStr: string | null | undefined,
  arriveStr: string | null | undefined
): number | null {
  if (!departStr || !arriveStr) return null
  const diff = Math.round(
    (new Date(arriveStr).getTime() - new Date(departStr).getTime()) / 60000
  )
  return diff > 0 ? diff : null
}
