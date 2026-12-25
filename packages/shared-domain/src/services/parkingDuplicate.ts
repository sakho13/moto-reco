import { calculateDistanceMeters, type GeoCoordinate } from './geoDistance'

/** この距離（メートル）以内に同じ種類の場所があれば、登録前に確認する */
export const PARKING_DUPLICATE_RADIUS_METERS = 30

/**
 * 重複が疑われる近さの場所を、近い順に返す
 *
 * @param candidates 同じ種類の場所
 */
export function findNearbyParkingPlaces<T extends GeoCoordinate>(
  place: GeoCoordinate,
  candidates: T[]
): { place: T; distanceMeters: number }[] {
  return candidates
    .map((candidate) => ({
      place: candidate,
      distanceMeters: Math.round(calculateDistanceMeters(place, candidate)),
    }))
    .filter(
      ({ distanceMeters }) => distanceMeters <= PARKING_DUPLICATE_RADIUS_METERS
    )
    .sort((a, b) => a.distanceMeters - b.distanceMeters)
}
