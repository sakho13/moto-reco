import {
  type ITouringPlanRepository,
  TouringPlanEntity,
} from '@repo/shared-domain'
import {
  createMyUserBikeId,
  createTouringPlanId,
  type MyUserBikeId,
  type TouringPlanId,
} from '@repo/shared-types'
import { getCurrentDate } from '@repo/shared-utils'
import { PrismaRepositoryBase } from './PrismaRepositoryBase'

const touringPlanSelect = {
  id: true,
  userMyBikeId: true,
  title: true,
  createdAt: true,
  updatedAt: true,
} as const

type TouringPlanRow = {
  id: string
  userMyBikeId: string
  title: string
  createdAt: Date
  updatedAt: Date
}

const toTouringPlanEntity = (row: TouringPlanRow): TouringPlanEntity =>
  new TouringPlanEntity({
    touringPlanId: createTouringPlanId(row.id),
    myUserBikeId: createMyUserBikeId(row.userMyBikeId),
    title: row.title,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  })

/**
 * ツーリングプラン（再利用可能なルートテンプレート）のPrisma実装リポジトリ
 */
export class PrismaTouringPlanRepository
  extends PrismaRepositoryBase
  implements ITouringPlanRepository
{
  async createPlan(plan: TouringPlanEntity): Promise<TouringPlanEntity> {
    const created = await this.connection.tUserMyBikeTouringPlan.create({
      data: {
        userMyBikeId: plan.myUserBikeId,
        title: plan.title,
      },
      select: touringPlanSelect,
    })

    return toTouringPlanEntity(created)
  }

  async updatePlan(plan: TouringPlanEntity): Promise<TouringPlanEntity> {
    const updated = await this.connection.tUserMyBikeTouringPlan.update({
      where: { id: plan.id },
      data: {
        title: plan.title,
      },
      select: touringPlanSelect,
    })

    return toTouringPlanEntity(updated)
  }

  async findPlans(myUserBikeId: MyUserBikeId): Promise<TouringPlanEntity[]> {
    const plans = await this.connection.tUserMyBikeTouringPlan.findMany({
      where: { userMyBikeId: myUserBikeId, deletedAt: null },
      select: touringPlanSelect,
      orderBy: { createdAt: 'desc' },
    })

    return plans.map(toTouringPlanEntity)
  }

  async findPlanById(
    planId: TouringPlanId,
    myUserBikeId: MyUserBikeId
  ): Promise<TouringPlanEntity | null> {
    const plan = await this.connection.tUserMyBikeTouringPlan.findFirst({
      where: { id: planId, userMyBikeId: myUserBikeId, deletedAt: null },
      select: touringPlanSelect,
    })

    if (!plan) return null

    return toTouringPlanEntity(plan)
  }

  /**
   * ツーリングプランを論理削除する
   *
   * @remarks
   * 所有者チェック（id と userMyBikeId の複合条件）を`where`に指定するため、
   * 一意フィールドのみを`where`に指定できる`update`ではなく`updateMany`を使用する。
   */
  async deletePlan(
    planId: TouringPlanId,
    myUserBikeId: MyUserBikeId
  ): Promise<void> {
    await this.connection.tUserMyBikeTouringPlan.updateMany({
      where: { id: planId, userMyBikeId: myUserBikeId },
      data: { deletedAt: getCurrentDate() },
    })
  }

  async countPlans(myUserBikeId: MyUserBikeId): Promise<number> {
    return this.connection.tUserMyBikeTouringPlan.count({
      where: { userMyBikeId: myUserBikeId, deletedAt: null },
    })
  }
}
