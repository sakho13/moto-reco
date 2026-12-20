import {
  type IMaintenanceSettingRepository,
  MaintenanceSettingEntity,
} from '@repo/shared-domain'
import {
  createMyUserBikeId,
  type MaintenanceType,
  type MyUserBikeId,
} from '@repo/shared-types'
import { PrismaRepositoryBase } from './PrismaRepositoryBase'

type MaintenanceSettingRow = {
  userMyBikeId: string
  type: MaintenanceType
  recommendedMileageInterval: number | null
  recommendedPeriodMonths: number | null
  isEnabled: boolean
}

const mapToEntity = (row: MaintenanceSettingRow): MaintenanceSettingEntity => {
  return new MaintenanceSettingEntity({
    myUserBikeId: createMyUserBikeId(row.userMyBikeId),
    type: row.type,
    recommendedMileageInterval: row.recommendedMileageInterval,
    recommendedPeriodMonths: row.recommendedPeriodMonths,
    isEnabled: row.isEnabled,
  })
}

/**
 * マイバイクごとのメンテナンス項目設定のPrisma実装
 */
export class PrismaMaintenanceSettingRepository
  extends PrismaRepositoryBase
  implements IMaintenanceSettingRepository
{
  async findMaintenanceSettings(
    myUserBikeId: MyUserBikeId
  ): Promise<MaintenanceSettingEntity[]> {
    const rows = await this.connection.tUserMyBikeMaintenanceSetting.findMany({
      where: { userMyBikeId: myUserBikeId },
    })

    return rows.map(mapToEntity)
  }

  async upsertMaintenanceSetting(
    maintenanceSetting: MaintenanceSettingEntity
  ): Promise<MaintenanceSettingEntity> {
    const data = {
      recommendedMileageInterval: maintenanceSetting.recommendedMileageInterval,
      recommendedPeriodMonths: maintenanceSetting.recommendedPeriodMonths,
      isEnabled: maintenanceSetting.isEnabled,
    }

    const row = await this.connection.tUserMyBikeMaintenanceSetting.upsert({
      where: {
        userMyBikeId_type: {
          userMyBikeId: maintenanceSetting.myUserBikeId,
          type: maintenanceSetting.type,
        },
      },
      create: {
        userMyBikeId: maintenanceSetting.myUserBikeId,
        type: maintenanceSetting.type,
        ...data,
      },
      update: data,
    })

    return mapToEntity(row)
  }

  async deleteMaintenanceSetting(
    myUserBikeId: MyUserBikeId,
    type: MaintenanceType
  ): Promise<void> {
    await this.connection.tUserMyBikeMaintenanceSetting.deleteMany({
      where: { userMyBikeId: myUserBikeId, type },
    })
  }
}
