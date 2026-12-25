import { type NextRequest, NextResponse } from 'next/server'
import { type Prisma, prisma } from '@repo/database'
import { findNearbyParkingPlaces } from '@repo/shared-domain'
import {
  PARKING_PLACE_KINDS,
  type ParkingPlaceDuplicateDetails,
  ParkingPlaceFieldsSchema,
} from '@repo/shared-types'
import { parsePaginationParams, requireAdmin } from '@/lib/api/auth'
import { buildListHeaders } from '@/lib/api/history'
import { PrismaParkingPlaceAdminRepository } from '@/lib/api/server/repositories/PrismaParkingPlaceAdminRepository'
import {
  getParkingPlaceStatus,
  PARKING_PLACE_STATUSES,
  type ParkingPlaceStatus,
} from '@/lib/parkingPlace'

const STATUS_WHERE: Record<ParkingPlaceStatus, Prisma.MParkingPlaceWhereInput> =
  {
    VISIBLE: { deletedAt: null, isHidden: false },
    HIDDEN: { deletedAt: null, isHidden: true },
    DELETED: { deletedAt: { not: null } },
  }

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request)
  if ('error' in auth) return auth.error

  const { skip, take, order, q } = parsePaginationParams(request)
  const { searchParams } = request.nextUrl
  const kind = PARKING_PLACE_KINDS.find((v) => v === searchParams.get('kind'))
  const status = PARKING_PLACE_STATUSES.find(
    (v) => v === searchParams.get('status')
  )

  const where: Prisma.MParkingPlaceWhereInput = {
    // 指定がなければ削除済みを除く
    ...(status ? STATUS_WHERE[status] : { deletedAt: null }),
    ...(kind ? { kind } : {}),
    ...(searchParams.get('flagged') === 'true'
      ? { flags: { some: { resolvedAt: null } } }
      : {}),
    ...(q
      ? { OR: [{ name: { contains: q } }, { address: { contains: q } }] }
      : {}),
  }

  const [places, total] = await Promise.all([
    prisma.mParkingPlace.findMany({
      where,
      skip,
      take,
      orderBy: [{ createdAt: order }, { id: order }],
      include: {
        createdBy: { select: { id: true, name: true } },
        _count: {
          select: { reports: true, flags: { where: { resolvedAt: null } } },
        },
      },
    }),
    prisma.mParkingPlace.count({ where }),
  ])

  return NextResponse.json(
    places.map(({ _count, ...place }) => ({
      ...place,
      status: getParkingPlaceStatus(place),
      reportCount: _count.reports,
      unresolvedFlagCount: _count.flags,
    })),
    { headers: buildListHeaders('parking-places', skip, places.length, total) }
  )
}

/**
 * 場所を登録する
 *
 * @remarks
 * 近くに同じ種類の場所があれば、登録せずに候補を返す（409）。`force: true` を付けると登録する。
 */
export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request)
  if ('error' in auth) return auth.error

  const body: unknown = await request.json().catch(() => null)
  const parsed = ParkingPlaceFieldsSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues.map((i) => i.message).join('、') },
      { status: 400 }
    )
  }

  const force = (body as { force?: unknown }).force === true
  if (!force) {
    const repository = new PrismaParkingPlaceAdminRepository(prisma)
    const nearby = findNearbyParkingPlaces(
      parsed.data,
      await repository.findNearbyCandidates([parsed.data])
    )
    if (nearby.length > 0) {
      const details: ParkingPlaceDuplicateDetails = {
        candidates: nearby.map(({ place, distanceMeters }) => ({
          placeId: place.id,
          name: place.name,
          distanceMeters,
        })),
      }
      return NextResponse.json(
        { message: 'すぐ近くに登録済みの場所があります', details },
        { status: 409 }
      )
    }
  }

  const place = await prisma.mParkingPlace.create({
    data: { ...parsed.data, createdByUserId: auth.ctx.userId },
  })
  return NextResponse.json(place, { status: 201 })
}
