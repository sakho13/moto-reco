import {
  ApiV1Error,
  type IMaintenanceSettingRepository,
  type IMyUserBikeRepository,
  MaintenanceItemResolutionService,
  MaintenanceSettingEntity,
  type UserEntity,
} from '@repo/shared-domain'
import type {
  MaintenanceItem,
  MaintenanceType,
  MyUserBikeId,
  UserId,
} from '@repo/shared-types'
import { MAINTENANCE_ITEMS_MASTER } from '@repo/shared-types'

type UpdateMaintenanceSettingParams = {
  myUserBikeId: MyUserBikeId
  user: UserEntity
  type: MaintenanceType
  recommendedMileageInterval: number | null
  recommendedPeriodMonths: number | null
  isEnabled: boolean
}

type ResetMaintenanceSettingParams = {
  myUserBikeId: MyUserBikeId
  user: UserEntity
  type: MaintenanceType
}

/**
 * メンテナンスサービス
 *
 * マイバイクの設定を反映したメンテナンス項目の取得と、設定の更新・リセットを担当
 */
export class MaintenanceService {
  constructor(
    private myUserBikeRepository: IMyUserBikeRepository,
    private maintenanceSettingRepository: IMaintenanceSettingRepository,
    private resolutionService: MaintenanceItemResolutionService = new MaintenanceItemResolutionService()
  ) {}

  /**
   * ユーザバイクのメンテナンス項目一覧を取得
   *
   * @param myUserBikeId ユーザバイクID
   * @param userId ユーザーID（アクセス権限チェック用）
   * @returns 設定を反映したメンテナンス項目一覧
   * @throws ApiV1Error バイクが見つからない場合
   */
  public async getMaintenanceItems(
    myUserBikeId: MyUserBikeId,
    userId: UserId
  ): Promise<MaintenanceItem[]> {
    const userBikeId = await this.findOwnedUserBikeId(myUserBikeId, userId)
    return this.resolveItems(myUserBikeId, userBikeId)
  }

  /**
   * メンテナンス項目の設定（点検間隔・通知）を更新
   *
   * @returns 設定を反映した当該メンテナンス項目
   * @throws ApiV1Error 設定を編集できないアカウント(FORBIDDEN)、バイクが見つからない場合(NOT_FOUND)
   */
  public async updateMaintenanceSetting(
    params: UpdateMaintenanceSettingParams
  ): Promise<MaintenanceItem> {
    this.assertCanEdit(params.user)
    const userBikeId = await this.findOwnedUserBikeId(
      params.myUserBikeId,
      params.user.id
    )

    await this.maintenanceSettingRepository.upsertMaintenanceSetting(
      new MaintenanceSettingEntity({
        myUserBikeId: params.myUserBikeId,
        type: params.type,
        recommendedMileageInterval: params.recommendedMileageInterval,
        recommendedPeriodMonths: params.recommendedPeriodMonths,
        isEnabled: params.isEnabled,
      })
    )

    return this.findResolvedItem(params.myUserBikeId, userBikeId, params.type)
  }

  /**
   * メンテナンス項目の設定を削除し、既定値に戻す
   *
   * @returns 既定に戻った当該メンテナンス項目
   * @throws ApiV1Error 設定を編集できないアカウント(FORBIDDEN)、バイクが見つからない場合(NOT_FOUND)
   */
  public async resetMaintenanceSetting(
    params: ResetMaintenanceSettingParams
  ): Promise<MaintenanceItem> {
    this.assertCanEdit(params.user)
    const userBikeId = await this.findOwnedUserBikeId(
      params.myUserBikeId,
      params.user.id
    )

    await this.maintenanceSettingRepository.deleteMaintenanceSetting(
      params.myUserBikeId,
      params.type
    )

    return this.findResolvedItem(params.myUserBikeId, userBikeId, params.type)
  }

  private assertCanEdit(user: UserEntity): void {
    if (!user.limits.canUse('editMaintenanceSetting')) {
      throw new ApiV1Error(
        'FORBIDDEN',
        user.limits.featureDeniedMessage('editMaintenanceSetting')
      )
    }
  }

  private async findOwnedUserBikeId(
    myUserBikeId: MyUserBikeId,
    userId: UserId
  ): Promise<string> {
    const myUserBike = await this.myUserBikeRepository.findMyUserBikeById(
      myUserBikeId,
      userId
    )

    if (!myUserBike) {
      throw new ApiV1Error('NOT_FOUND', '指定されたバイクが見つかりません')
    }

    return myUserBike.userBikeId
  }

  /**
   * 設定を反映した項目にIDを付与する。IDは {userBikeId}_{maintenanceType} の形式
   */
  private async resolveItems(
    myUserBikeId: MyUserBikeId,
    userBikeId: string
  ): Promise<MaintenanceItem[]> {
    const settings =
      await this.maintenanceSettingRepository.findMaintenanceSettings(
        myUserBikeId
      )

    return this.resolutionService
      .resolve(MAINTENANCE_ITEMS_MASTER, settings)
      .map((item) => ({ ...item, id: `${userBikeId}_${item.type}` }))
  }

  private async findResolvedItem(
    myUserBikeId: MyUserBikeId,
    userBikeId: string,
    type: MaintenanceType
  ): Promise<MaintenanceItem> {
    const items = await this.resolveItems(myUserBikeId, userBikeId)
    const item = items.find((i) => i.type === type)

    if (!item) {
      throw new ApiV1Error(
        'NOT_FOUND',
        '指定されたメンテナンス項目が見つかりません'
      )
    }

    return item
  }
}
