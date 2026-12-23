import { Hono } from 'hono'
import { prisma } from '@repo/database'
import { UnsubscribeTokenService } from '@repo/email'
import { ApiV1Error } from '@repo/shared-domain'
import {
  type ApiResponseNotificationSetting,
  type ApiResponseNotificationUnsubscribe,
  NotificationSettingUpdateRequestSchema,
  NotificationUnsubscribeQuerySchema,
  type SuccessResponse,
} from '@repo/shared-types'
import { honoAuthMiddleware } from '../../middlewares/honoAuth'
import {
  zodValidateJson,
  zodValidateQuery,
} from '../../middlewares/zodValidation'
import { PrismaNotificationSettingRepository } from '../../repositories/PrismaNotificationSettingRepository'
import { PrismaUserRepository } from '../../repositories/PrismaUserRepository'
import { NotificationSettingService } from '../../services/NotificationSettingService'
import { ReminderEmailUnsubscribeService } from '../../services/ReminderEmailUnsubscribeService'

const userNotificationSettings = new Hono().basePath('/notification-settings')

const buildService = () =>
  new NotificationSettingService(
    new PrismaNotificationSettingRepository(prisma)
  )

const buildUnsubscribeTokenService = () => {
  try {
    return new UnsubscribeTokenService(process.env.EMAIL_UNSUBSCRIBE_SECRET)
  } catch (error) {
    console.error('お知らせメールの停止を受け付けられません', error)
    throw new ApiV1Error(
      'SERVER_ERROR',
      'メールを止められませんでした。時間をおいてもう一度お試しください'
    )
  }
}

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
 * 通知設定を更新する。通知の種類（メンテナンス・保険の満了）ごとに省略でき、省略した種類は変えない。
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

/**
 * POST /api/v1/user/notification-settings/unsubscribe?token=&kind=
 *
 * お知らせメールを止める。kind は maintenance（省略時）か insurance。
 *
 * @remarks
 * - 認証不要（完全公開エンドポイント）。お知らせメールに記載されたトークンのみで完結する
 * - メールソフトのワンクリック解除（RFC 8058）からも呼ばれる。本文はフォーム形式で届くため読まない
 */
userNotificationSettings.post(
  '/unsubscribe',
  zodValidateQuery(NotificationUnsubscribeQuerySchema),
  async (c) => {
    const { token, kind } = c.req.valid('query')

    await new ReminderEmailUnsubscribeService(
      buildUnsubscribeTokenService(),
      new PrismaUserRepository(prisma),
      new PrismaNotificationSettingRepository(prisma)
    ).unsubscribe(token, kind)

    return c.json<SuccessResponse<ApiResponseNotificationUnsubscribe>>(
      {
        status: 'success',
        data: {},
        message:
          kind === 'insurance'
            ? '保険の満了のお知らせメールを停止しました'
            : 'メンテナンスのお知らせメールを停止しました',
      },
      200
    )
  }
)

/**
 * GET /api/v1/user/notification-settings/unsubscribe?token=&kind=
 *
 * メールを止める画面へ移す。設定は変えない。
 *
 * @remarks
 * ワンクリック解除に対応していないメールソフトは、ヘッダーのURLをブラウザで開く。
 */
userNotificationSettings.get('/unsubscribe', (c) => {
  const token = c.req.query('token') ?? ''
  const kind = c.req.query('kind')
  const kindQuery = kind ? `&kind=${encodeURIComponent(kind)}` : ''
  return c.redirect(
    `/app/unsubscribe?token=${encodeURIComponent(token)}${kindQuery}`
  )
})

export default userNotificationSettings
