import { type NextRequest, NextResponse } from 'next/server'
import { prisma } from '@repo/database'
import { ParkingPlaceFieldsSchema } from '@repo/shared-types'
import { getCurrentDate } from '@repo/shared-utils'
import { requireAdmin } from '@/lib/api/auth'
import { getParkingPlaceStatus } from '@/lib/parkingPlace'

type Params = { params: Promise<{ id: string }> }

/** 詳細で返す報告の最大件数 */
const MAX_REPORTS = 50

const USER_SELECT = { select: { id: true, name: true } } as const
const notFound = () =>
  NextResponse.json({ message: '場所が見つかりません' }, { status: 404 })

export async function GET(request: NextRequest, { params }: Params) {
  const auth = await requireAdmin(request)
  if ('error' in auth) return auth.error

  const { id } = await params
  const place = await prisma.mParkingPlace.findUnique({
    where: { id },
    include: {
      createdBy: USER_SELECT,
      flags: { orderBy: { createdAt: 'desc' }, include: { user: USER_SELECT } },
      reports: {
        orderBy: [{ visitedAt: 'desc' }, { createdAt: 'desc' }],
        take: MAX_REPORTS,
        include: { user: USER_SELECT },
      },
      _count: { select: { reports: true } },
    },
  })
  if (!place) return notFound()

  const { _count, ...rest } = place
  return NextResponse.json({
    ...rest,
    status: getParkingPlaceStatus(place),
    reportCount: _count.reports,
    unresolvedFlagCount: place.flags.filter((f) => !f.resolvedAt).length,
  })
}

async function update(request: NextRequest, { params }: Params) {
  const auth = await requireAdmin(request)
  if ('error' in auth) return auth.error

  const parsed = ParkingPlaceFieldsSchema.safeParse(
    await request.json().catch(() => null)
  )
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues.map((i) => i.message).join('、') },
      { status: 400 }
    )
  }

  const { id } = await params
  const { count } = await prisma.mParkingPlace.updateMany({
    where: { id, deletedAt: null },
    data: parsed.data,
  })
  return count > 0 ? NextResponse.json({ id }) : notFound()
}

// Refineのdata providerはデフォルトでPATCHを使用するため、PUTと同じ処理をPATCHにも割り当てる
export { update as PUT, update as PATCH }

/**
 * 場所を削除する（論理削除）
 *
 * @remarks
 * 報告は残し、未対応の通報は対応済みにする。
 */
export async function DELETE(request: NextRequest, { params }: Params) {
  const auth = await requireAdmin(request)
  if ('error' in auth) return auth.error

  const { id } = await params
  const now = getCurrentDate()
  const deleted = await prisma.$transaction(async (tx) => {
    const { count } = await tx.mParkingPlace.updateMany({
      where: { id, deletedAt: null },
      data: { deletedAt: now },
    })
    if (count === 0) return false
    await tx.tParkingPlaceFlag.updateMany({
      where: { placeId: id, resolvedAt: null },
      data: { resolvedAt: now },
    })
    return true
  })
  return deleted ? NextResponse.json({ id }) : notFound()
}
