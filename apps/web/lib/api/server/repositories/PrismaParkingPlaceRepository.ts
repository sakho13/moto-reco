import type { MParkingPlace, Prisma, TParkingPlaceReport } from '@repo/database'
import {
  type GeoBounds,
  type IParkingPlaceRepository,
  ParkingPlaceEntity,
  ParkingPlaceReportEntity,
  type ParkingPlaceWithReports,
} from '@repo/shared-domain'
import {
  createMyUserBikeId,
  createParkingPlaceId,
  createParkingPlaceReportId,
  createUserId,
  type ParkingPlaceFlagReason,
  type ParkingPlaceId,
  type ParkingPlaceKind,
  type ParkingPlaceReportId,
  type UserId,
} from '@repo/shared-types'
import { PrismaRepositoryBase } from './PrismaRepositoryBase'

/** 公開中の場所の条件 */
const VISIBLE = {
  isHidden: false,
  deletedAt: null,
} satisfies Prisma.MParkingPlaceWhereInput

const NEWEST_REPORT_FIRST = [
  { visitedAt: 'desc' },
  { createdAt: 'desc' },
] satisfies Prisma.TParkingPlaceReportOrderByWithRelationInput[]

const toDate = (dateOnly: string): Date => new Date(`${dateOnly}T00:00:00Z`)
const toDateOnly = (date: Date): string => date.toISOString().slice(0, 10)

export class PrismaParkingPlaceRepository
  extends PrismaRepositoryBase
  implements IParkingPlaceRepository
{
  async findPlacesWithReports(params: {
    bounds: GeoBounds
    kind?: ParkingPlaceKind
    reportsSince: string
  }): Promise<ParkingPlaceWithReports[]> {
    const records = await this.connection.mParkingPlace.findMany({
      where: {
        ...VISIBLE,
        ...this.buildBoundsWhere(params.bounds),
        kind: params.kind,
      },
      include: {
        reports: {
          where: { visitedAt: { gte: toDate(params.reportsSince) } },
          orderBy: NEWEST_REPORT_FIRST,
        },
      },
    })
    return records.map((record) => ({
      place: this.toPlaceEntity(record),
      reports: record.reports.map((report) => this.toReportEntity(report)),
    }))
  }

  async findPlaces(params: {
    bounds: GeoBounds
    kind: ParkingPlaceKind
  }): Promise<ParkingPlaceEntity[]> {
    const records = await this.connection.mParkingPlace.findMany({
      where: {
        ...VISIBLE,
        ...this.buildBoundsWhere(params.bounds),
        kind: params.kind,
      },
    })
    return records.map((record) => this.toPlaceEntity(record))
  }

  async findPlaceById(
    placeId: ParkingPlaceId
  ): Promise<ParkingPlaceEntity | null> {
    const record = await this.connection.mParkingPlace.findFirst({
      where: { ...VISIBLE, id: placeId },
    })
    return record ? this.toPlaceEntity(record) : null
  }

  async findReports(
    placeId: ParkingPlaceId
  ): Promise<ParkingPlaceReportEntity[]> {
    const records = await this.connection.tParkingPlaceReport.findMany({
      where: { placeId },
      orderBy: NEWEST_REPORT_FIRST,
    })
    return records.map((record) => this.toReportEntity(record))
  }

  async createPlace(
    place: ParkingPlaceEntity,
    createdByUserId: UserId
  ): Promise<ParkingPlaceId> {
    const { id: _, ...value } = place.toJson()
    const record = await this.connection.mParkingPlace.create({
      data: { ...value, createdByUserId },
      select: { id: true },
    })
    return createParkingPlaceId(record.id)
  }

  async createReport(
    report: ParkingPlaceReportEntity
  ): Promise<ParkingPlaceReportId> {
    const {
      id: _,
      createdAt,
      myUserBikeId,
      visitedOn,
      conditions,
      ...value
    } = report.toJson()
    const record = await this.connection.tParkingPlaceReport.create({
      data: {
        ...value,
        ...conditions,
        userMyBikeId: myUserBikeId,
        visitedAt: toDate(visitedOn),
        createdAt,
      },
      select: { id: true },
    })
    return createParkingPlaceReportId(record.id)
  }

  async deleteReport(params: {
    reportId: ParkingPlaceReportId
    placeId: ParkingPlaceId
    userId: UserId
  }): Promise<boolean> {
    const { count } = await this.connection.tParkingPlaceReport.deleteMany({
      where: {
        id: params.reportId,
        placeId: params.placeId,
        userId: params.userId,
      },
    })
    return count > 0
  }

  async countPlacesCreatedSince(userId: UserId, since: Date): Promise<number> {
    return this.connection.mParkingPlace.count({
      where: { createdByUserId: userId, createdAt: { gte: since } },
    })
  }

  async countReportsCreatedSince(userId: UserId, since: Date): Promise<number> {
    return this.connection.tParkingPlaceReport.count({
      where: { userId, createdAt: { gte: since } },
    })
  }

  async hasFlag(placeId: ParkingPlaceId, userId: UserId): Promise<boolean> {
    const flag = await this.connection.tParkingPlaceFlag.findUnique({
      where: { placeId_userId: { placeId, userId } },
      select: { id: true },
    })
    return flag !== null
  }

  async createFlag(params: {
    placeId: ParkingPlaceId
    userId: UserId
    reason: ParkingPlaceFlagReason
    note: string | null
  }): Promise<void> {
    await this.connection.tParkingPlaceFlag.create({ data: params })
  }

  async countUnresolvedFlags(placeId: ParkingPlaceId): Promise<number> {
    return this.connection.tParkingPlaceFlag.count({
      where: { placeId, resolvedAt: null },
    })
  }

  async hidePlace(placeId: ParkingPlaceId): Promise<void> {
    await this.connection.mParkingPlace.update({
      where: { id: placeId },
      data: { isHidden: true },
    })
  }

  async lockUser(userId: UserId): Promise<void> {
    await this.connection
      .$queryRaw`SELECT 1 FROM "MUser" WHERE "id" = ${userId} FOR UPDATE`
  }

  async lockPlace(placeId: ParkingPlaceId): Promise<void> {
    await this.connection
      .$queryRaw`SELECT 1 FROM "MParkingPlace" WHERE "id" = ${placeId} FOR UPDATE`
  }

  private buildBoundsWhere(bounds: GeoBounds): Prisma.MParkingPlaceWhereInput {
    return {
      latitude: { gte: bounds.minLatitude, lte: bounds.maxLatitude },
      longitude: { gte: bounds.minLongitude, lte: bounds.maxLongitude },
    }
  }

  private toPlaceEntity(record: MParkingPlace): ParkingPlaceEntity {
    return new ParkingPlaceEntity({
      id: createParkingPlaceId(record.id),
      kind: record.kind,
      name: record.name,
      address: record.address,
      latitude: record.latitude,
      longitude: record.longitude,
      isAllDay: record.isAllDay,
      feeNote: record.feeNote,
      capacity: record.capacity,
      lodgingParkingLocation: record.lodgingParkingLocation,
      reservation: record.reservation,
    })
  }

  private toReportEntity(
    record: TParkingPlaceReport
  ): ParkingPlaceReportEntity {
    return new ParkingPlaceReportEntity({
      id: createParkingPlaceReportId(record.id),
      placeId: createParkingPlaceId(record.placeId),
      userId: createUserId(record.userId),
      myUserBikeId: record.userMyBikeId
        ? createMyUserBikeId(record.userMyBikeId)
        : null,
      displacement: record.displacement,
      couldPark: record.couldPark,
      failReasons: record.failReasons,
      conditions: {
        reservation: record.reservation,
        displacementLimit: record.displacementLimit,
        roominess: record.roominess,
        isCovered: record.isCovered,
        surface: record.surface,
        hasEntranceStep: record.hasEntranceStep,
        paymentType: record.paymentType,
        canGroundLock: record.canGroundLock,
        hasCamera: record.hasCamera,
      },
      comment: record.comment,
      visitedOn: toDateOnly(record.visitedAt),
      createdAt: record.createdAt,
    })
  }
}
