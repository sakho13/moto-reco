import type { MaintenanceType, MyUserBikeId } from '@repo/shared-types'
import { MaintenanceSettingEntity } from '../entities/MaintenanceSettingEntity'

export interface IMaintenanceSettingRepository {
  /**
   * マイバイクのメンテナンス項目の設定をすべて取得する（設定のない項目は含まない）
   */
  findMaintenanceSettings(
    myUserBikeId: MyUserBikeId
  ): Promise<MaintenanceSettingEntity[]>

  /**
   * メンテナンス項目の設定を登録する。同じマイバイク・種別の設定があれば上書きする
   */
  upsertMaintenanceSetting(
    maintenanceSetting: MaintenanceSettingEntity
  ): Promise<MaintenanceSettingEntity>

  /**
   * メンテナンス項目の設定を削除する。設定がなければ何もしない
   */
  deleteMaintenanceSetting(
    myUserBikeId: MyUserBikeId,
    type: MaintenanceType
  ): Promise<void>
}
