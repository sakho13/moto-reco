import { Hono } from 'hono'
import { prisma } from '@repo/database'
import { ApiV1Error, type UserEntity } from '@repo/shared-domain'
import {
  type ApiResponseAwardBook,
  type ApiResponseAwardSeen,
  type ApiResponseUnseenAwards,
  AwardBookQuerySchema,
  AwardSeenRequestSchema,
  AwardShareImageQuerySchema,
  createMyUserBikeId,
  createUserAwardId,
  type SuccessResponse,
} from '@repo/shared-types'
import { renderAwardShareImage } from '../awardShare/renderAwardShareImage'
import { honoAuthMiddleware } from '../middlewares/honoAuth'
import { zodValidateJson, zodValidateQuery } from '../middlewares/zodValidation'
import { PrismaAwardRepository } from '../repositories/PrismaAwardRepository'
import { AwardService } from '../services/AwardService'
import type { HonoVariables } from '../types/hono'

const awards = new Hono<{ Variables: HonoVariables }>()

const createAwardService = () =>
  new AwardService(new PrismaAwardRepository(prisma))

/**
 * バッジを獲得できるアカウントか確かめる
 *
 * @throws ApiV1Error バッジを獲得できないアカウント（ゲスト）の場合(FORBIDDEN)
 */
const assertCanUseAward = (user: UserEntity): void => {
  if (!user.limits.canUse('award')) {
    throw new ApiV1Error('FORBIDDEN', user.limits.featureDeniedMessage('award'))
  }
}

/**
 * バッジコレクション（獲得状況と次の目標）を取得する
 */
awards.get(
  '/',
  honoAuthMiddleware,
  zodValidateQuery(AwardBookQuerySchema),
  async (c) => {
    const { userEntity } = c.var.user!
    assertCanUseAward(userEntity)
    const { myBikeId } = c.req.valid('query')
    const data = await createAwardService().getAwardBook(
      userEntity.id,
      myBikeId ? createMyUserBikeId(myBikeId) : undefined
    )
    return c.json<SuccessResponse<ApiResponseAwardBook>>({
      status: 'success',
      data,
    })
  }
)

/**
 * 獲得演出をまだ見ていないアワードを取得する
 */
awards.get('/unseen', honoAuthMiddleware, async (c) => {
  const { userEntity } = c.var.user!
  assertCanUseAward(userEntity)
  const data = await createAwardService().getUnseenAwards(userEntity.id)
  return c.json<SuccessResponse<ApiResponseUnseenAwards>>({
    status: 'success',
    data,
  })
})

/**
 * 獲得演出を見たことを記録する
 */
awards.post(
  '/seen',
  honoAuthMiddleware,
  zodValidateJson(AwardSeenRequestSchema),
  async (c) => {
    const { userEntity } = c.var.user!
    assertCanUseAward(userEntity)
    const { userAwardIds } = c.req.valid('json')
    const updatedCount = await createAwardService().markAsSeen(
      userEntity.id,
      userAwardIds.map(createUserAwardId)
    )
    return c.json<SuccessResponse<ApiResponseAwardSeen>>({
      status: 'success',
      data: { updatedCount },
    })
  }
)

/**
 * 獲得したバッジの共有画像（PNG）を取得する
 *
 * @remarks
 * ライダーの名前・愛車の名前は、クエリで入れるかを選べる。
 */
awards.get(
  '/:userAwardId/share-image',
  honoAuthMiddleware,
  zodValidateQuery(AwardShareImageQuerySchema),
  async (c) => {
    const { userEntity } = c.var.user!
    assertCanUseAward(userEntity)
    const { format, rider, bike } = c.req.valid('query')
    const riderName = rider === '1' ? userEntity.name : null
    const card = await createAwardService().getShareCard(
      userEntity.id,
      createUserAwardId(c.req.param('userAwardId')),
      riderName,
      bike === '1'
    )
    if (!card) {
      throw new ApiV1Error('NOT_FOUND', 'バッジが見つかりません')
    }
    try {
      return await renderAwardShareImage(card, format)
    } catch (error) {
      console.error('[AWARD_SHARE_IMAGE] 共有画像を作れませんでした', error)
      throw new ApiV1Error('SERVER_ERROR', '共有画像を作れませんでした')
    }
  }
)

export default awards
