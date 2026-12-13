import type {
  MaintenanceItem,
  MaintenanceItemDefinition,
} from '@repo/shared-types'
import { MaintenanceSettingEntity } from '../entities/MaintenanceSettingEntity'

/**
 * マイバイクの設定を反映したメンテナンス項目（ID なし）
 */
export type ResolvedMaintenanceItem = Omit<MaintenanceItem, 'id'>

/**
 * メンテナンス項目の定義（既定値）とマイバイクの設定を合わせるドメインサービス
 *
 * @remarks
 * 設定がある項目は、その設定の点検間隔で既定値を丸ごと置き換える（null は「目安なし」）。
 * 項目の件数と並び順は定義のまま変えない。
 */
export class MaintenanceItemResolutionService {
  /**
   * 定義に設定を反映したメンテナンス項目一覧を返す
   */
  public resolve(
    definitions: readonly MaintenanceItemDefinition[],
    settings: readonly MaintenanceSettingEntity[]
  ): ResolvedMaintenanceItem[] {
    const settingByType = new Map(
      settings.map((setting) => [setting.type, setting])
    )

    return definitions.map((definition) => {
      const setting = settingByType.get(definition.type)
      return {
        ...definition,
        recommendedMileageInterval: setting
          ? setting.recommendedMileageInterval
          : definition.recommendedMileageInterval,
        recommendedPeriodMonths: setting
          ? setting.recommendedPeriodMonths
          : definition.recommendedPeriodMonths,
        defaultRecommendedMileageInterval:
          definition.recommendedMileageInterval,
        defaultRecommendedPeriodMonths: definition.recommendedPeriodMonths,
        isEnabled: setting?.isEnabled ?? true,
        isCustomized: setting !== undefined,
      }
    })
  }
}
