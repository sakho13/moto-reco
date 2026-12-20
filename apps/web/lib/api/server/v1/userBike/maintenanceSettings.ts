import { Hono } from 'hono'
import { z } from 'zod'
import { prisma } from '@repo/database'
import {
  type ApiResponseMaintenanceSetting,
  createMyUserBikeId,
  MaintenanceSettingTypeParamSchema,
  MaintenanceSettingUpdateRequestSchema,
  type SuccessResponse,
} from '@repo/shared-types'
import { honoAuthMiddleware } from '../../middlewares/honoAuth'
import {
  zodValidateJson,
  zodValidateParam,
} from '../../middlewares/zodValidation'
import { PrismaMaintenanceSettingRepository } from '../../repositories/PrismaMaintenanceSettingRepository'
import { PrismaMyUserBikeRepository } from '../../repositories/PrismaMyUserBikeRepository'
import { MaintenanceService } from '../../services/MaintenanceService'

const userBikeMaintenanceSettings = new Hono().basePath(
  '/bike/:myUserBikeId/maintenance-settings'
)

const MaintenanceTypeParamsSchema = z.object({
  maintenanceType: MaintenanceSettingTypeParamSchema,
})

const buildService = () =>
  new MaintenanceService(
    new PrismaMyUserBikeRepository(prisma),
    new PrismaMaintenanceSettingRepository(prisma)
  )

/**
 * PUT /api/v1/user-bike/bike/:myUserBikeId/maintenance-settings/:maintenanceType
 *
 * メンテナンス項目の点検間隔・通知の設定を更新する。
 * 設定を編集できないアカウント（ゲスト）は 403 となる。
 */
userBikeMaintenanceSettings.put(
  '/:maintenanceType',
  honoAuthMiddleware,
  zodValidateParam(MaintenanceTypeParamsSchema),
  zodValidateJson(MaintenanceSettingUpdateRequestSchema),
  async (c) => {
    const { userEntity } = c.var.user!
    const myUserBikeId = c.req.param('myUserBikeId')
    const { maintenanceType } = c.req.valid('param')
    const body = c.req.valid('json')

    const maintenanceItem = await buildService().updateMaintenanceSetting({
      myUserBikeId: createMyUserBikeId(myUserBikeId),
      user: userEntity,
      type: maintenanceType,
      recommendedMileageInterval: body.recommendedMileageInterval,
      recommendedPeriodMonths: body.recommendedPeriodMonths,
      isEnabled: body.isEnabled,
    })

    return c.json<SuccessResponse<ApiResponseMaintenanceSetting>>(
      {
        status: 'success',
        data: { maintenanceItem },
        message: 'メンテナンス項目設定更新成功',
      },
      200
    )
  }
)

/**
 * DELETE /api/v1/user-bike/bike/:myUserBikeId/maintenance-settings/:maintenanceType
 *
 * メンテナンス項目の設定を削除し、既定値に戻す。
 */
userBikeMaintenanceSettings.delete(
  '/:maintenanceType',
  honoAuthMiddleware,
  zodValidateParam(MaintenanceTypeParamsSchema),
  async (c) => {
    const { userEntity } = c.var.user!
    const myUserBikeId = c.req.param('myUserBikeId')
    const { maintenanceType } = c.req.valid('param')

    const maintenanceItem = await buildService().resetMaintenanceSetting({
      myUserBikeId: createMyUserBikeId(myUserBikeId),
      user: userEntity,
      type: maintenanceType,
    })

    return c.json<SuccessResponse<ApiResponseMaintenanceSetting>>(
      {
        status: 'success',
        data: { maintenanceItem },
        message: 'メンテナンス項目設定リセット成功',
      },
      200
    )
  }
)

export default userBikeMaintenanceSettings
