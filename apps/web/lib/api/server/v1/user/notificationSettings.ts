import { Hono } from 'hono'
import { prisma } from '@repo/database'
import {
  type ApiResponseNotificationSetting,
  NotificationSettingUpdateRequestSchema,
  type SuccessResponse,
} from '@repo/shared-types'
import { honoAuthMiddleware } from '../../middlewares/honoAuth'
import { zodValidateJson } from '../../middlewares/zodValidation'
import { PrismaNotificationSettingRepository } from '../../repositories/PrismaNotificationSettingRepository'
import { NotificationSettingService } from '../../services/NotificationSettingService'

const userNotificationSettings = new Hono().basePath('/notification-settings')

const buildService = () =>
  new NotificationSettingService(
    new PrismaNotificationSettingRepository(prisma)
  )

/**
 * GET /api/v1/user/notification-settings
 *
 * 通知設定を取得する。保存していなければ既定値を返す。
 */
userNotificationSettings.get('/', honoAuthMiddleware, async (c) => {
  const { userEntity } = c.var.user!

  const notificationSetting = await buildService().getNotificationSetting(
    userEntity.id
  )

  return c.json<SuccessResponse<ApiResponseNotificationSetting>>(
    {
      status: 'success',
      data: { notificationSetting },
      message: '通知設定取得成功',
    },
    200
  )
})

/**
 * PUT /api/v1/user/notification-settings
 *
 * 通知設定を更新する。
 * 通知を利用できないアカウント（ゲスト）は 403 となる。
 */
userNotificationSettings.put(
  '/',
  honoAuthMiddleware,
  zodValidateJson(NotificationSettingUpdateRequestSchema),
  async (c) => {
    const { userEntity } = c.var.user!
    const body = c.req.valid('json')

    const notificationSetting = await buildService().updateNotificationSetting({
      user: userEntity,
      notificationSetting: body,
    })

    return c.json<SuccessResponse<ApiResponseNotificationSetting>>(
      {
        status: 'success',
        data: { notificationSetting },
        message: '通知設定更新成功',
      },
      200
    )
  }
)

export default userNotificationSettings
