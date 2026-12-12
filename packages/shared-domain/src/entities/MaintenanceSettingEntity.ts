import type {
  MaintenanceSetting,
  MaintenanceType,
  MyUserBikeId,
} from '@repo/shared-types'
import { ApiV1Error } from '../errors/ApiV1Error'

/**
 * マイバイクごとのメンテナンス項目の設定を表すエンティティ
 *
 * @remarks
 * マイバイクとメンテナンス種別の組で一意に識別する。
 * 点検間隔の null は「その目安なし」を表す。
 */
export class MaintenanceSettingEntity {
  private _value: MaintenanceSetting

  constructor(maintenanceSetting: MaintenanceSetting) {
    const { recommendedMileageInterval, recommendedPeriodMonths } =
      maintenanceSetting

    if (
      recommendedMileageInterval !== null &&
      (!Number.isInteger(recommendedMileageInterval) ||
        recommendedMileageInterval <= 0)
    ) {
      throw new ApiV1Error(
        'INVALID_REQUEST',
        '走行距離の点検間隔は1以上の整数である必要があります'
      )
    }

    if (
      recommendedPeriodMonths !== null &&
      (!Number.isInteger(recommendedPeriodMonths) ||
        recommendedPeriodMonths <= 0)
    ) {
      throw new ApiV1Error(
        'INVALID_REQUEST',
        '期間の点検間隔は1以上の整数である必要があります'
      )
    }

    this._value = maintenanceSetting
  }

  public get myUserBikeId(): MyUserBikeId {
    return this._value.myUserBikeId
  }

  public get type(): MaintenanceType {
    return this._value.type
  }

  public get recommendedMileageInterval(): number | null {
    return this._value.recommendedMileageInterval
  }

  public get recommendedPeriodMonths(): number | null {
    return this._value.recommendedPeriodMonths
  }

  public get isEnabled(): boolean {
    return this._value.isEnabled
  }

  public toJson(): MaintenanceSetting {
    return this._value
  }
}
