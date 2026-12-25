const EARTH_RADIUS_METERS = 6_371_000
const toRadians = (degrees: number): number => (degrees * Math.PI) / 180
const toDegrees = (radians: number): number => (radians * 180) / Math.PI

export type GeoCoordinate = { latitude: number; longitude: number }

export type GeoBounds = {
  minLatitude: number
  maxLatitude: number
  minLongitude: number
  maxLongitude: number
}

/**
 * 2地点間の直線距離（メートル）を求める
 */
export function calculateDistanceMeters(
  from: GeoCoordinate,
  to: GeoCoordinate
): number {
  const deltaLatitude = toRadians(to.latitude - from.latitude)
  const deltaLongitude = toRadians(to.longitude - from.longitude)
  const a =
    Math.sin(deltaLatitude / 2) ** 2 +
    Math.cos(toRadians(from.latitude)) *
      Math.cos(toRadians(to.latitude)) *
      Math.sin(deltaLongitude / 2) ** 2
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(a)))
}

/**
 * 中心から半径 `radiusMeters` の円を含む、緯度・経度の範囲を求める
 *
 * @remarks
 * DB で大まかに絞り込むための範囲。角は円の外なので、実際の距離で絞り直すこと。
 */
export function calculateGeoBounds(
  center: GeoCoordinate,
  radiusMeters: number
): GeoBounds {
  const angularRadius = radiusMeters / EARTH_RADIUS_METERS
  const latitudeDelta = toDegrees(angularRadius)
  // 高緯度ほど経度1度の距離は短くなる。極付近ではすべての経度を範囲にする
  const ratio = Math.sin(angularRadius) / Math.cos(toRadians(center.latitude))
  const longitudeDelta =
    ratio > 0 && ratio < 1 ? toDegrees(Math.asin(ratio)) : 180

  return {
    minLatitude: center.latitude - latitudeDelta,
    maxLatitude: center.latitude + latitudeDelta,
    minLongitude: center.longitude - longitudeDelta,
    maxLongitude: center.longitude + longitudeDelta,
  }
}
