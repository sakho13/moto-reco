import {
  ApiV1Error,
  type IMaintenanceLogRepository,
  type IMaintenanceSettingRepository,
  type IMyUserBikeRepository,
  MaintenanceItemResolutionService,
  MaintenanceScheduleCalculationService,
} from '@repo/shared-domain'
import type {
  MaintenanceScheduleForecast,
  MyUserBikeId,
  UserId,
} from '@repo/shared-types'
import { MAINTENANCE_ITEMS_MASTER } from '@repo/shared-types'

type GetMaintenanceScheduleParams = {
  myUserBikeId: MyUserBikeId
  userId: UserId
  /** 上位N件に絞る場合に指定 */
  limit?: number
  /** true のとき通知オフの項目も含める */
  includeDisabled?: boolean
  /** 算出基準時刻。テスト時以外は省略してよい（省略時は現在時刻） */
  now?: Date
}

/**
 * 点検予定（メンテナンス項目ごとの次回時期）の取得を担当するサービス
 *
 * @remarks
 * 算出そのものは `@repo/shared-domain` の
 * `MaintenanceScheduleCalculationService`（純粋なドメインロジック）に委譲し、
 * このクラスはリポジトリからの取得・アクセス権限チェック・
 * 項目の引き渡しのみを担う。
 * 項目はマイバイクの設定（点検間隔）を反映したもので、
 * 通知オフ（`isEnabled === false`）の項目は、`includeDisabled` を指定しない限り算出の対象から除く。
 */
export class MaintenanceScheduleService {
  constructor(
    private myUserBikeRepository: IMyUserBikeRepository,
    private maintenanceLogRepository: IMaintenanceLogRepository,
    private maintenanceSettingRepository: IMaintenanceSettingRepository,
    private resolutionService: MaintenanceItemResolutionService = new MaintenanceItemResolutionService(),
    private calculationService: MaintenanceScheduleCalculationService = new MaintenanceScheduleCalculationService()
  ) {}

  public async getMaintenanceSchedule(
    params: GetMaintenanceScheduleParams
  ): Promise<MaintenanceScheduleForecast[]> {
    const myUserBike = await this.myUserBikeRepository.findMyUserBikeById(
      params.myUserBikeId,
      params.userId
    )

    if (!myUserBike) {
      throw new ApiV1Error('NOT_FOUND', '指定されたバイクが見つかりません')
    }

    const logs = await this.maintenanceLogRepository.findAllMaintenanceLogs(
      params.myUserBikeId,
      'desc'
    )

    const settings =
      await this.maintenanceSettingRepository.findMaintenanceSettings(
        params.myUserBikeId
      )
    const targetItems = this.resolutionService
      .resolve(MAINTENANCE_ITEMS_MASTER, settings)
      .filter((item) => params.includeDisabled || item.isEnabled)

    const forecasts = this.calculationService.calculate({
      currentMileage: myUserBike.totalMileage,
      now: params.now ?? new Date(),
      masterItems: targetItems,
      maintenanceLogs: logs.map((log) => ({
        performedAt: log.performedAt,
        mileage: log.mileage,
        types: log.items.map((item) => item.maintenanceType),
      })),
    })

    return params.limit ? forecasts.slice(0, params.limit) : forecasts
  }
}
