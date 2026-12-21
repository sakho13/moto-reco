import { Prisma } from '@repo/database'
import type {
  AwardBikeSummary,
  AwardStatistics,
  CreateUserAwardInput,
  IAwardRepository,
  UserAwardRecord,
} from '@repo/shared-domain'
import {
  createMyUserBikeId,
  createUserAwardId,
  createUserId,
  type UserAwardId,
  type UserId,
} from '@repo/shared-types'
import { getBikeDisplayName } from '@repo/shared-utils'
import { PrismaRepositoryBase } from './PrismaRepositoryBase'

type UserAwardRow = {
  id: string
  userId: string
  category: UserAwardRecord['category']
  tier: number
  scope: UserAwardRecord['scope']
  scopeKey: string
  userMyBikeId: string | null
  bikeNameSnapshot: string | null
  achievedAt: Date
  seenAt: Date | null
  isRetroactive: boolean
}

type TouringDistanceRow = {
  total: bigint | number | null
}

type TouringSpotCountRow = {
  max: bigint | number | null
}

export class PrismaAwardRepository
  extends PrismaRepositoryBase
  implements IAwardRepository
{
  async findAwardsByUserId(userId: UserId): Promise<UserAwardRecord[]> {
    const rows = await this.connection.tUserAward.findMany({
      where: { userId },
      orderBy: [{ achievedAt: 'asc' }, { tier: 'asc' }],
    })
    return rows.map(toRecord)
  }

  async findUnseenAwards(userId: UserId): Promise<UserAwardRecord[]> {
    const rows = await this.connection.tUserAward.findMany({
      where: { userId, seenAt: null },
      orderBy: [{ achievedAt: 'asc' }, { tier: 'asc' }],
    })
    return rows.map(toRecord)
  }

  async createAwards(
    userId: UserId,
    awards: readonly CreateUserAwardInput[]
  ): Promise<number> {
    if (awards.length === 0) return 0
    const result = await this.connection.tUserAward.createMany({
      data: awards.map((a) => ({
        userId,
        category: a.category,
        tier: a.tier,
        scope: a.scope,
        scopeKey: a.scopeKey,
        userMyBikeId: a.myUserBikeId,
        bikeNameSnapshot: a.bikeNameSnapshot,
        achievedAt: a.achievedAt,
        isRetroactive: a.isRetroactive,
      })),
      skipDuplicates: true,
    })
    return result.count
  }

  async markAsSeen(
    userId: UserId,
    userAwardIds: readonly UserAwardId[],
    seenAt: Date
  ): Promise<number> {
    if (userAwardIds.length === 0) return 0
    const result = await this.connection.tUserAward.updateMany({
      where: { userId, id: { in: [...userAwardIds] }, seenAt: null },
      data: { seenAt },
    })
    return result.count
  }

  async getUserStatistics(
    userId: UserId,
    maxTouringDistanceKm: number
  ): Promise<AwardStatistics['user']> {
    const [fuelCount, touringCount, bikeCount, distanceRows, spotRows] =
      await Promise.all([
        this.connection.tUserMyBikeFuelLog.count({
          where: { userMyBike: { userId } },
        }),
        this.connection.tUserMyBikeTouring.count({
          where: { userMyBike: { userId }, status: 'COMPLETED' },
        }),
        // 手放した愛車も「迎えた愛車」として数える。登録上限は所有中の台数だけで数えるため、上限とは一致しない
        this.connection.tUserMyBike.count({ where: { userId } }),
        // 列どうしの差は Prisma の集計で扱えないため SQL で合算する
        this.connection.$queryRaw<TouringDistanceRow[]>(
          Prisma.sql`
          SELECT COALESCE(SUM(t."end_mileage" - t."start_mileage"), 0) AS "total"
          FROM "TUserMyBikeTouring" t
          INNER JOIN "TUserMyBike" b ON b."id" = t."my_bike_id"
          WHERE b."user_id" = ${userId}
            AND t."status" = 'COMPLETED'
            AND t."start_mileage" IS NOT NULL
            AND t."end_mileage" IS NOT NULL
            AND t."end_mileage" > t."start_mileage"
            AND t."end_mileage" - t."start_mileage" <= ${maxTouringDistanceKm}
        `
        ),
        // 完了したツーリングごとに立ち寄ったスポット（休憩・スキップを除く）を数え、いちばん多い数を取る
        this.connection.$queryRaw<TouringSpotCountRow[]>(
          Prisma.sql`
          SELECT COALESCE(MAX(c."spot_count"), 0) AS "max"
          FROM (
            SELECT COUNT(*) AS "spot_count"
            FROM "TUserMyBikeTouringSpot" s
            INNER JOIN "TUserMyBikeTouring" t ON t."id" = s."touring_id"
            INNER JOIN "TUserMyBike" b ON b."id" = t."my_bike_id"
            WHERE b."user_id" = ${userId}
              AND t."status" = 'COMPLETED'
              AND s."type" = 'SPOT'
              AND s."is_skipped" = false
            GROUP BY s."touring_id"
          ) c
        `
        ),
      ])

    return {
      fuelCount,
      touringCount,
      touringMaxSpotCount: Number(spotRows[0]?.max ?? 0),
      touringDistanceKm: Number(distanceRows[0]?.total ?? 0),
      bikeCount,
    }
  }

  async findBikes(userId: UserId): Promise<AwardBikeSummary[]> {
    const rows = await this.connection.tUserMyBike.findMany({
      where: { userId },
      orderBy: { ownedAt: 'asc' },
      select: {
        id: true,
        nickname: true,
        ownStatus: true,
        userBike: {
          select: {
            totalMileage: true,
            bike: {
              select: {
                modelName: true,
                manufacturer: { select: { name: true } },
              },
            },
          },
        },
      },
    })

    return rows.map((row) => ({
      myUserBikeId: createMyUserBikeId(row.id),
      bikeName: getBikeDisplayName({
        nickname: row.nickname,
        manufacturerName: row.userBike.bike?.manufacturer?.name ?? null,
        modelName: row.userBike.bike?.modelName ?? null,
      }),
      isOwned: row.ownStatus === 'OWN',
      odometerKm: row.userBike.totalMileage,
    }))
  }

  async findAwardsInitializedAt(userId: UserId): Promise<Date | null> {
    const row = await this.connection.mUser.findUnique({
      where: { id: userId },
      select: { awardsInitializedAt: true },
    })
    return row?.awardsInitializedAt ?? null
  }

  async saveAwardsInitializedAt(
    userId: UserId,
    initializedAt: Date
  ): Promise<void> {
    await this.connection.mUser.updateMany({
      where: { id: userId, awardsInitializedAt: null },
      data: { awardsInitializedAt: initializedAt },
    })
  }
}

function toRecord(row: UserAwardRow): UserAwardRecord {
  return {
    id: createUserAwardId(row.id),
    userId: createUserId(row.userId),
    category: row.category,
    tier: row.tier,
    scope: row.scope,
    scopeKey: row.scopeKey,
    myUserBikeId: row.userMyBikeId
      ? createMyUserBikeId(row.userMyBikeId)
      : null,
    bikeNameSnapshot: row.bikeNameSnapshot,
    achievedAt: row.achievedAt,
    seenAt: row.seenAt,
    isRetroactive: row.isRetroactive,
  }
}
