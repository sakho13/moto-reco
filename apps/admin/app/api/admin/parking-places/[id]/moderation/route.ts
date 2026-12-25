import { type NextRequest, NextResponse } from 'next/server'
import { prisma } from '@repo/database'
import { getCurrentDate } from '@repo/shared-utils'
import { requireAdmin } from '@/lib/api/auth'
import { PARKING_PLACE_MODERATION_ACTIONS } from '@/lib/parkingPlace'

/**
 * 場所を公開する・非表示にする
 *
 * @remarks
 * 今の状態のままにする判断にも使う。どちらの場合も、未対応の通報を対応済みにする。
 * 対応済みの通報は数えないため、公開に戻した直後の1件でまた非表示になることはない。
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request)
  if ('error' in auth) return auth.error

  const body = (await request.json().catch(() => null)) as {
    action?: unknown
  } | null
  const action = PARKING_PLACE_MODERATION_ACTIONS.find(
    (v) => v === body?.action
  )
  if (!action) {
    return NextResponse.json(
      { message: 'action は PUBLISH または HIDE を指定してください' },
      { status: 400 }
    )
  }

  const { id } = await params
  const updated = await prisma.$transaction(async (tx) => {
    // 先に場所の行を更新してロックし、同時に届いた通報の処理と順番に行う
    const { count } = await tx.mParkingPlace.updateMany({
      where: action === 'PUBLISH' ? { id } : { id, deletedAt: null },
      data:
        action === 'PUBLISH'
          ? { isHidden: false, deletedAt: null }
          : { isHidden: true },
    })
    if (count === 0) return false
    await tx.tParkingPlaceFlag.updateMany({
      where: { placeId: id, resolvedAt: null },
      data: { resolvedAt: getCurrentDate() },
    })
    return true
  })
  return updated
    ? NextResponse.json({ id })
    : NextResponse.json({ message: '場所が見つかりません' }, { status: 404 })
}
