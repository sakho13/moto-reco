import {
  calculateGeoBounds,
  type GeoCoordinate,
  PARKING_DUPLICATE_RADIUS_METERS,
} from '@repo/shared-domain'
import type { ParkingPlaceFields, ParkingPlaceKind } from '@repo/shared-types'
import type {
  IParkingPlaceAdminRepository,
  NearbyCandidate,
} from '../interfaces/IParkingPlaceAdminRepository'
import { PrismaRepositoryBase } from './PrismaRepositoryBase'

export class PrismaParkingPlaceAdminRepository
  extends PrismaRepositoryBase
  implements IParkingPlaceAdminRepository
{
  async findNearbyCandidates(
    places: (GeoCoordinate & { kind: ParkingPlaceKind })[]
  ): Promise<NearbyCandidate[]> {
    if (places.length === 0) return []
    return this.connection.mParkingPlace.findMany({
      where: {
        isHidden: false,
        deletedAt: null,
        OR: places.map((place) => {
          const bounds = calculateGeoBounds(
            place,
            PARKING_DUPLICATE_RADIUS_METERS
          )
          return {
            kind: place.kind,
            latitude: { gte: bounds.minLatitude, lte: bounds.maxLatitude },
            longitude: { gte: bounds.minLongitude, lte: bounds.maxLongitude },
          }
        }),
      },
      select: {
        id: true,
        name: true,
        kind: true,
        latitude: true,
        longitude: true,
      },
    })
  }

  async createPlaces(
    places: ParkingPlaceFields[],
    createdByUserId: string
  ): Promise<number> {
    const { count } = await this.connection.mParkingPlace.createMany({
      data: places.map((place) => ({ ...place, createdByUserId })),
    })
    return count
  }
}
