import {
  ApiV1Error,
  type IMyUserBikeRepository,
  type ISpotRepository,
  type ITouringRepository,
  SpotEntity,
  type TouringEntity,
} from '@repo/shared-domain'
import type { SpotReorderRequest } from '@repo/shared-types'
import {
  createSpotId,
  type MyUserBikeId,
  type SpotId,
  type SpotType,
  type TouringId,
  type UserId,
} from '@repo/shared-types'
import { getCurrentDate } from '@repo/shared-utils'
import { isSameIdSet } from '../utils/isSameIdSet'

type RegisterSpotParams = {
  touringId: TouringId
  myUserBikeId: MyUserBikeId
  userId: UserId
  type?: SpotType
  name?: string
  memo?: string
  latitude?: number
  longitude?: number
  arrivedAt?: Date
  departedAt?: Date
}

type UpdateSpotParams = {
  spotId: SpotId
  touringId: TouringId
  myUserBikeId: MyUserBikeId
  userId: UserId
  name?: string | null
  memo?: string | null
  latitude?: number | null
  longitude?: number | null
  arrivedAt?: Date | null
  departedAt?: Date | null
  isSkipped?: boolean
}

export class SpotService {
  constructor(
    private spotRepository: ISpotRepository,
    private touringRepository: ITouringRepository,
    private myUserBikeRepository: IMyUserBikeRepository
  ) {}

  public async registerSpot(params: RegisterSpotParams): Promise<SpotEntity> {
    const myUserBike = await this.myUserBikeRepository.findMyUserBikeById(
      params.myUserBikeId,
      params.userId
    )

    if (!myUserBike) {
      throw new ApiV1Error('NOT_FOUND', '指定されたバイクが見つかりません')
    }

    const touring = await this.touringRepository.findTouringById(
      params.touringId,
      params.myUserBikeId
    )

    if (!touring) {
      throw new ApiV1Error('NOT_FOUND', '指定されたツーリングが見つかりません')
    }

    try {
      // 到着日時は常に指定値、未指定の場合は現在時刻（実績は常にこの意味）
      const arrivedAt = params.arrivedAt ?? getCurrentDate()

      const spotType = params.type ?? 'SPOT'

      const existingSpots = await this.spotRepository.findSpotsByTouringId(
        params.touringId
      )
      let sortOrder = existingSpots.length

      // SPOTを記録する場合、次の未到着スポットの前に挿入する
      if (spotType === 'SPOT') {
        const nextUnvisited =
          existingSpots
            .filter(
              (s) => s.type === 'SPOT' && s.arrivedAt === null && !s.isSkipped
            )
            .sort((a, b) => a.sortOrder - b.sortOrder)[0] ?? null

        if (nextUnvisited !== null) {
          await this.spotRepository.shiftSortOrdersFrom(
            params.touringId,
            nextUnvisited.sortOrder
          )
          sortOrder = nextUnvisited.sortOrder
        }
      }

      const spot = new SpotEntity({
        spotId: createSpotId(''),
        touringId: params.touringId,
        type: spotType,
        name: params.name ?? null,
        memo: params.memo ?? null,
        latitude: params.latitude ?? null,
        longitude: params.longitude ?? null,
        plannedArrivalAt: null,
        plannedDepartureAt: null,
        arrivedAt,
        departedAt: params.departedAt ?? null,
        isSkipped: false,
        skippedAt: null,
        sortOrder,
      })

      return await this.spotRepository.createSpot(spot)
    } catch (error) {
      if (error instanceof Error) {
        throw new ApiV1Error('INVALID_REQUEST', error.message)
      }
      throw error
    }
  }

  public async getSpots(
    touringId: TouringId,
    myUserBikeId: MyUserBikeId,
    userId: UserId
  ): Promise<SpotEntity[]> {
    const myUserBike = await this.myUserBikeRepository.findMyUserBikeById(
      myUserBikeId,
      userId
    )

    if (!myUserBike) {
      throw new ApiV1Error('NOT_FOUND', '指定されたバイクが見つかりません')
    }

    const touring = await this.touringRepository.findTouringById(
      touringId,
      myUserBikeId
    )

    if (!touring) {
      throw new ApiV1Error('NOT_FOUND', '指定されたツーリングが見つかりません')
    }

    return await this.spotRepository.findSpotsByTouringId(touringId)
  }

  /**
   * 複数ツーリングのスポットをツーリングごとにまとめて取得する
   *
   * @remarks
   * 所有者の確認は行わない。`TouringService.getTourings` などで所有者を確認して
   * 取得したツーリングだけを渡すこと。
   */
  public async getSpotsGroupedByTouring(
    tourings: TouringEntity[]
  ): Promise<Map<TouringId, SpotEntity[]>> {
    const spots = await this.spotRepository.findSpotsByTouringIds(
      tourings.map((touring) => touring.id)
    )

    const grouped = new Map<TouringId, SpotEntity[]>()
    for (const spot of spots) {
      const group = grouped.get(spot.touringId)
      if (group) {
        group.push(spot)
      } else {
        grouped.set(spot.touringId, [spot])
      }
    }
    return grouped
  }

  public async updateSpot(params: UpdateSpotParams): Promise<SpotEntity> {
    const myUserBike = await this.myUserBikeRepository.findMyUserBikeById(
      params.myUserBikeId,
      params.userId
    )

    if (!myUserBike) {
      throw new ApiV1Error('NOT_FOUND', '指定されたバイクが見つかりません')
    }

    const touring = await this.touringRepository.findTouringById(
      params.touringId,
      params.myUserBikeId
    )

    if (!touring) {
      throw new ApiV1Error('NOT_FOUND', '指定されたツーリングが見つかりません')
    }

    const existingSpot = await this.spotRepository.findSpotById(
      params.spotId,
      params.touringId
    )

    if (!existingSpot) {
      throw new ApiV1Error('NOT_FOUND', '指定されたスポットが見つかりません')
    }

    try {
      // isSkippedの変更に応じてskippedAtをサーバ側で設定する
      const isSkipped =
        params.isSkipped !== undefined
          ? params.isSkipped
          : existingSpot.isSkipped
      let skippedAt = existingSpot.skippedAt
      if (params.isSkipped !== undefined) {
        skippedAt = params.isSkipped ? getCurrentDate() : null
      }

      const updatedSpot = new SpotEntity({
        spotId: existingSpot.id,
        touringId: existingSpot.touringId,
        type: existingSpot.type,
        name: params.name !== undefined ? params.name : existingSpot.name,
        memo: params.memo !== undefined ? params.memo : existingSpot.memo,
        latitude:
          params.latitude !== undefined
            ? params.latitude
            : existingSpot.latitude,
        longitude:
          params.longitude !== undefined
            ? params.longitude
            : existingSpot.longitude,
        plannedArrivalAt: existingSpot.plannedArrivalAt,
        plannedDepartureAt: existingSpot.plannedDepartureAt,
        arrivedAt:
          params.arrivedAt !== undefined
            ? params.arrivedAt
            : existingSpot.arrivedAt,
        departedAt:
          params.departedAt !== undefined
            ? params.departedAt
            : existingSpot.departedAt,
        isSkipped,
        skippedAt,
        sortOrder: existingSpot.sortOrder,
      })

      return await this.spotRepository.updateSpot(updatedSpot)
    } catch (error) {
      if (error instanceof Error) {
        throw new ApiV1Error('INVALID_REQUEST', error.message)
      }
      throw error
    }
  }

  public async deleteSpot(
    spotId: SpotId,
    touringId: TouringId,
    myUserBikeId: MyUserBikeId,
    userId: UserId
  ): Promise<void> {
    const myUserBike = await this.myUserBikeRepository.findMyUserBikeById(
      myUserBikeId,
      userId
    )

    if (!myUserBike) {
      throw new ApiV1Error('NOT_FOUND', '指定されたバイクが見つかりません')
    }

    const touring = await this.touringRepository.findTouringById(
      touringId,
      myUserBikeId
    )

    if (!touring) {
      throw new ApiV1Error('NOT_FOUND', '指定されたツーリングが見つかりません')
    }

    const existingSpot = await this.spotRepository.findSpotById(
      spotId,
      touringId
    )

    if (!existingSpot) {
      throw new ApiV1Error('NOT_FOUND', '指定されたスポットが見つかりません')
    }

    await this.spotRepository.deleteSpot(spotId, touringId)
  }

  public async reorderSpots(
    spotIds: SpotReorderRequest['spotIds'],
    touringId: TouringId,
    myUserBikeId: MyUserBikeId,
    userId: UserId
  ): Promise<void> {
    const myUserBike = await this.myUserBikeRepository.findMyUserBikeById(
      myUserBikeId,
      userId
    )

    if (!myUserBike) {
      throw new ApiV1Error('NOT_FOUND', '指定されたバイクが見つかりません')
    }

    const touring = await this.touringRepository.findTouringById(
      touringId,
      myUserBikeId
    )

    if (!touring) {
      throw new ApiV1Error('NOT_FOUND', '指定されたツーリングが見つかりません')
    }

    // 他ツーリング（他ユーザー含む）のスポットIDが混入していないか、過不足なく一致するかを検証する
    const currentSpots =
      await this.spotRepository.findSpotsByTouringId(touringId)
    if (
      !isSameIdSet(
        spotIds,
        currentSpots.map((spot) => spot.id)
      )
    ) {
      throw new ApiV1Error(
        'INVALID_REQUEST',
        '並び替え対象のスポットが最新の状態と一致しません。画面を再読み込みしてください'
      )
    }

    await this.spotRepository.reorderSpots(
      spotIds.map((id) => createSpotId(id)),
      touringId
    )
  }
}
