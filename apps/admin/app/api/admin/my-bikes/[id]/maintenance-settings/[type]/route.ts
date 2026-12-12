import { type NextRequest, NextResponse } from 'next/server'
import { prisma } from '@repo/database'
import {
  type MaintenanceType,
  MaintenanceSettingTypeParamSchema,
  MaintenanceSettingUpdateRequestSchema,
} from '@repo/shared-types'
import { requireAdmin } from '@/lib/api/auth'

type Params = { params: Promise<{ id: string; type: string }> }

type Target =
  | { myBikeId: string; type: MaintenanceType }
  | { error: NextResponse }

const SETTING_SELECT = {
  type: true,
  recommendedMileageInterval: true,
  recommendedPeriodMonths: true,
  isEnabled: true,
  updatedAt: true,
} as const

/**
 * パスのマイバイクとメンテナンス種別を確かめる
 */
async function resolveTarget({ params }: Params): Promise<Target> {
  const { id, type } = await params

  const parsedType = MaintenanceSettingTypeParamSchema.safeParse(type)
  if (!parsedType.success) {
    return {
      error: NextResponse.json(
        { message: parsedType.error.issues[0]?.message },
        { status: 400 }
      ),
    }
  }

  const myBike = await prisma.tUserMyBike.findUnique({
    where: { id },
    select: { id: true },
  })
  if (!myBike) {
    return {
      error: NextResponse.json({ message: 'Not Found' }, { status: 404 }),
    }
  }

  return { myBikeId: myBike.id, type: parsedType.data }
}

/**
 * マイバイクのメンテナンス項目の点検間隔と通知を設定する
 */
export async function PUT(request: NextRequest, context: Params) {
  const auth = await requireAdmin(request)
  if ('error' in auth) return auth.error

  const target = await resolveTarget(context)
  if ('error' in target) return target.error

  const body: unknown = await request.json().catch(() => null)
  if (typeof body !== 'object' || body === null) {
    return NextResponse.json(
      { message: 'リクエストの形式が正しくありません' },
      { status: 400 }
    )
  }
  const parsedBody = MaintenanceSettingUpdateRequestSchema.safeParse(body)
  if (!parsedBody.success) {
    return NextResponse.json(
      { message: parsedBody.error.issues[0]?.message },
      { status: 400 }
    )
  }

  const setting = await prisma.tUserMyBikeMaintenanceSetting.upsert({
    where: {
      userMyBikeId_type: {
        userMyBikeId: target.myBikeId,
        type: target.type,
      },
    },
    create: {
      userMyBikeId: target.myBikeId,
      type: target.type,
      ...parsedBody.data,
    },
    update: parsedBody.data,
    select: SETTING_SELECT,
  })

  return NextResponse.json(setting)
}

/**
 * マイバイクのメンテナンス項目の設定を消し、既定の点検間隔に戻す
 */
export async function DELETE(request: NextRequest, context: Params) {
  const auth = await requireAdmin(request)
  if ('error' in auth) return auth.error

  const target = await resolveTarget(context)
  if ('error' in target) return target.error

  await prisma.tUserMyBikeMaintenanceSetting.deleteMany({
    where: { userMyBikeId: target.myBikeId, type: target.type },
  })

  return new NextResponse(null, { status: 204 })
}
