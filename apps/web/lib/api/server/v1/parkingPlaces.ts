import { Hono } from 'hono'
import { createMiddleware } from 'hono/factory'
import { type Prisma, prisma } from '@repo/database'
import { ApiV1Error } from '@repo/shared-domain'
import {
  type ApiResponseParkingPlaceCreate,
  type ApiResponseParkingPlaceDetail,
  type ApiResponseParkingPlaceSearch,
  type ApiResponseParkingReportCreate,
  createParkingPlaceId,
  createParkingPlaceReportId,
  ParkingPlaceCreateRequestSchema,
  ParkingPlaceDetailQuerySchema,
  ParkingPlaceFlagRequestSchema,
  ParkingPlaceSearchQuerySchema,
  ParkingReportCreateRequestSchema,
  type SuccessResponse,
} from '@repo/shared-types'
import { honoAuthMiddleware } from '../middlewares/honoAuth'
import { zodValidateJson, zodValidateQuery } from '../middlewares/zodValidation'
import { PrismaMyUserBikeRepository } from '../repositories/PrismaMyUserBikeRepository'
import { PrismaParkingPlaceRepository } from '../repositories/PrismaParkingPlaceRepository'
import { ParkingPlaceService } from '../services/ParkingPlaceService'

const parkingPlaces = new Hono()

/** ゲストは駐車場さがしを使えない */
const rejectGuest = createMiddleware(async (c, next) => {
  if (c.var.user!.userEntity.role === 'GUEST') {
    throw new ApiV1Error(
      'FORBIDDEN',
      '駐車場さがしを使うには、アカウントの登録が必要です'
    )
  }
  await next()
})

const buildService = (
  connection: typeof prisma | Prisma.TransactionClient = prisma
) =>
  new ParkingPlaceService(
    new PrismaParkingPlaceRepository(connection),
    new PrismaMyUserBikeRepository(connection)
  )

/**
 * GET /api/v1/parking-places
 *
 * 周辺の駐車場・宿泊施設を近い順に返す（最大100件）。
 */
parkingPlaces.get(
  '/',
  honoAuthMiddleware,
  rejectGuest,
  zodValidateQuery(ParkingPlaceSearchQuerySchema),
  async (c) => {
    const { userEntity } = c.var.user!
    const result = await buildService().search(
      userEntity.id,
      c.req.valid('query')
    )

    return c.json<SuccessResponse<ApiResponseParkingPlaceSearch>>(
      { status: 'success', data: result, message: '周辺検索成功' },
      200
    )
  }
)

/**
 * POST /api/v1/parking-places
 *
 * 場所を登録する。30m以内に同じ種類の場所があれば 409 と候補を返す（`force: true` で登録できる）。
 * `report` を付けると、最初の報告も同時に登録する。
 */
parkingPlaces.post(
  '/',
  honoAuthMiddleware,
  rejectGuest,
  zodValidateJson(ParkingPlaceCreateRequestSchema),
  async (c) => {
    const { userEntity } = c.var.user!
    const { report, ...place } = c.req.valid('json')

    const placeId = await prisma.$transaction(async (t) => {
      const service = buildService(t)
      const createdId = await service.createPlace(userEntity.id, place)
      if (report) await service.createReport(userEntity.id, createdId, report)
      return createdId
    })

    return c.json<SuccessResponse<ApiResponseParkingPlaceCreate>>(
      { status: 'success', data: { placeId }, message: '場所の登録成功' },
      201
    )
  }
)

/**
 * GET /api/v1/parking-places/:placeId
 */
parkingPlaces.get(
  '/:placeId',
  honoAuthMiddleware,
  rejectGuest,
  zodValidateQuery(ParkingPlaceDetailQuerySchema),
  async (c) => {
    const { userEntity } = c.var.user!
    const detail = await buildService().getDetail({
      placeId: createParkingPlaceId(c.req.param('placeId')),
      userId: userEntity.id,
      myUserBikeId: c.req.valid('query').myUserBikeId,
    })

    return c.json<SuccessResponse<ApiResponseParkingPlaceDetail>>(
      { status: 'success', data: detail, message: '場所の取得成功' },
      200
    )
  }
)

/**
 * POST /api/v1/parking-places/:placeId/reports
 */
parkingPlaces.post(
  '/:placeId/reports',
  honoAuthMiddleware,
  rejectGuest,
  zodValidateJson(ParkingReportCreateRequestSchema),
  async (c) => {
    const { userEntity } = c.var.user!
    const placeId = createParkingPlaceId(c.req.param('placeId'))
    const input = c.req.valid('json')

    const reportId = await prisma.$transaction((t) =>
      buildService(t).createReport(userEntity.id, placeId, input)
    )

    return c.json<SuccessResponse<ApiResponseParkingReportCreate>>(
      { status: 'success', data: { reportId }, message: '報告の登録成功' },
      201
    )
  }
)

/**
 * DELETE /api/v1/parking-places/:placeId/reports/:reportId
 *
 * 自分の報告だけ削除できる。
 */
parkingPlaces.delete(
  '/:placeId/reports/:reportId',
  honoAuthMiddleware,
  rejectGuest,
  async (c) => {
    const { userEntity } = c.var.user!
    await buildService().deleteReport({
      placeId: createParkingPlaceId(c.req.param('placeId')),
      reportId: createParkingPlaceReportId(c.req.param('reportId')),
      userId: userEntity.id,
    })

    return c.json<SuccessResponse<undefined>>(
      { status: 'success', data: undefined, message: '報告の削除成功' },
      200
    )
  }
)

/**
 * POST /api/v1/parking-places/:placeId/flags
 *
 * 場所の問題を通報する（1人1回）。3人から通報された場所は非表示になる。
 */
parkingPlaces.post(
  '/:placeId/flags',
  honoAuthMiddleware,
  rejectGuest,
  zodValidateJson(ParkingPlaceFlagRequestSchema),
  async (c) => {
    const { userEntity } = c.var.user!
    const placeId = createParkingPlaceId(c.req.param('placeId'))
    const input = c.req.valid('json')

    await prisma.$transaction((t) =>
      buildService(t).flagPlace(userEntity.id, placeId, input)
    )

    return c.json<SuccessResponse<undefined>>(
      { status: 'success', data: undefined, message: '問題の報告成功' },
      201
    )
  }
)

export default parkingPlaces
