import { Hono } from 'hono'
import { prisma } from '@repo/database'
import {
  type ApiResponseInsuranceDetail,
  type ApiResponseInsuranceList,
  createInsuranceId,
  createMyUserBikeId,
  InsuranceIdParamSchema,
  InsuranceListQuerySchema,
  InsuranceUpsertRequestSchema,
  type SuccessResponse,
} from '@repo/shared-types'
import { honoAuthMiddleware } from '../../middlewares/honoAuth'
import {
  zodValidateJson,
  zodValidateParam,
  zodValidateQuery,
} from '../../middlewares/zodValidation'
import { PrismaInsuranceRepository } from '../../repositories/PrismaInsuranceRepository'
import { PrismaMyUserBikeRepository } from '../../repositories/PrismaMyUserBikeRepository'
import { InsuranceService } from '../../services/InsuranceService'

const userBikeInsurances = new Hono().basePath('/bike/:myUserBikeId/insurances')

const buildService = () =>
  new InsuranceService(
    new PrismaMyUserBikeRepository(prisma),
    new PrismaInsuranceRepository(prisma)
  )

/**
 * GET /api/v1/user-bike/bike/:myUserBikeId/insurances
 *
 * 保険（自賠責・任意保険）の一覧を満了日の新しい順に返す。クエリ `type` で種別を絞れる。
 */
userBikeInsurances.get(
  '/',
  honoAuthMiddleware,
  zodValidateQuery(InsuranceListQuerySchema),
  async (c) => {
    const { userEntity } = c.var.user!
    const { type } = c.req.valid('query')

    const insurances = await buildService().getInsurances({
      myUserBikeId: createMyUserBikeId(c.req.param('myUserBikeId')),
      userId: userEntity.id,
      type,
    })

    return c.json<SuccessResponse<ApiResponseInsuranceList>>(
      {
        status: 'success',
        data: { insurances },
        message: '保険一覧取得成功',
      },
      200
    )
  }
)

/**
 * POST /api/v1/user-bike/bike/:myUserBikeId/insurances
 *
 * 保険を登録する。ゲストは登録件数に上限がある。
 */
userBikeInsurances.post(
  '/',
  honoAuthMiddleware,
  zodValidateJson(InsuranceUpsertRequestSchema),
  async (c) => {
    const { userEntity } = c.var.user!

    const insurance = await buildService().createInsurance({
      myUserBikeId: createMyUserBikeId(c.req.param('myUserBikeId')),
      user: userEntity,
      input: c.req.valid('json'),
    })

    return c.json<SuccessResponse<ApiResponseInsuranceDetail>>(
      {
        status: 'success',
        data: { insurance },
        message: '保険登録成功',
      },
      201
    )
  }
)

/**
 * GET /api/v1/user-bike/bike/:myUserBikeId/insurances/:insuranceId
 */
userBikeInsurances.get(
  '/:insuranceId',
  honoAuthMiddleware,
  zodValidateParam(InsuranceIdParamSchema),
  async (c) => {
    const { userEntity } = c.var.user!
    const { insuranceId } = c.req.valid('param')

    const insurance = await buildService().getInsurance({
      myUserBikeId: createMyUserBikeId(c.req.param('myUserBikeId')),
      userId: userEntity.id,
      insuranceId: createInsuranceId(insuranceId),
    })

    return c.json<SuccessResponse<ApiResponseInsuranceDetail>>(
      {
        status: 'success',
        data: { insurance },
        message: '保険取得成功',
      },
      200
    )
  }
)

/**
 * PUT /api/v1/user-bike/bike/:myUserBikeId/insurances/:insuranceId
 *
 * 保険を更新する（全項目の置き換え）。契約の更新は PUT ではなく POST で新しい契約として登録する。
 */
userBikeInsurances.put(
  '/:insuranceId',
  honoAuthMiddleware,
  zodValidateParam(InsuranceIdParamSchema),
  zodValidateJson(InsuranceUpsertRequestSchema),
  async (c) => {
    const { userEntity } = c.var.user!
    const { insuranceId } = c.req.valid('param')

    const insurance = await buildService().updateInsurance({
      myUserBikeId: createMyUserBikeId(c.req.param('myUserBikeId')),
      userId: userEntity.id,
      insuranceId: createInsuranceId(insuranceId),
      input: c.req.valid('json'),
    })

    return c.json<SuccessResponse<ApiResponseInsuranceDetail>>(
      {
        status: 'success',
        data: { insurance },
        message: '保険更新成功',
      },
      200
    )
  }
)

/**
 * DELETE /api/v1/user-bike/bike/:myUserBikeId/insurances/:insuranceId
 */
userBikeInsurances.delete(
  '/:insuranceId',
  honoAuthMiddleware,
  zodValidateParam(InsuranceIdParamSchema),
  async (c) => {
    const { userEntity } = c.var.user!
    const { insuranceId } = c.req.valid('param')

    await buildService().deleteInsurance({
      myUserBikeId: createMyUserBikeId(c.req.param('myUserBikeId')),
      userId: userEntity.id,
      insuranceId: createInsuranceId(insuranceId),
    })

    return c.json<SuccessResponse<undefined>>(
      {
        status: 'success',
        data: undefined,
        message: '保険削除成功',
      },
      200
    )
  }
)

export default userBikeInsurances
