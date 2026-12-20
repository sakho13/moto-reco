import {
  ApiV1Error,
  type IMyUserBikeRepository,
  type ITouringPlanRepository,
  type ITouringPlanSpotRepository,
  type TouringPlanEntity,
  TouringPlanSpotEntity,
} from '@repo/shared-domain'
import type { TouringPlanSpotReorderRequest } from '@repo/shared-types'
import {
  createTouringPlanSpotId,
  type MyUserBikeId,
  type TouringPlanId,
  type TouringPlanRouteType,
  type TouringPlanSpotId,
  type UserId,
} from '@repo/shared-types'
import { isSameIdSet } from '../utils/isSameIdSet'
import {
  computeTouringPlanSpotTimes,
  type TouringPlanSpotWithTimes,
} from './computeTouringPlanSpotTimes'

type RegisterPlanSpotParams = {
  planId: TouringPlanId
  myUserBikeId: MyUserBikeId
  userId: UserId
  type: 'SPOT' | 'BREAK'
  name?: string
  memo?: string
  latitude?: number
  longitude?: number
  stayMinutes?: number
  travelMinutesFromPrev?: number
  routeTypeFromPrev?: TouringPlanRouteType
}

type UpdatePlanSpotParams = {
  spotId: TouringPlanSpotId
  planId: TouringPlanId
  myUserBikeId: MyUserBikeId
  userId: UserId
  name?: string | null
  memo?: string | null
  latitude?: number | null
  longitude?: number | null
  stayMinutes?: number | null
  travelMinutesFromPrev?: number | null
  routeTypeFromPrev?: TouringPlanRouteType | null
}

/**
 * ツーリングプランのロケーション（出発地・経由地・休憩・目的地）に関する
 * ビジネスロジックを実装するサービス
 */
export class TouringPlanSpotService {
  constructor(
    private touringPlanSpotRepository: ITouringPlanSpotRepository,
    private touringPlanRepository: ITouringPlanRepository,
    private myUserBikeRepository: IMyUserBikeRepository
  ) {}

  /**
   * 経由地・休憩（SPOT/BREAK）をプランの末尾に追加する
   */
  public async registerPlanSpot(
    params: RegisterPlanSpotParams
  ): Promise<TouringPlanSpotWithTimes> {
    await this._findPlanOrThrow(
      params.planId,
      params.myUserBikeId,
      params.userId
    )

    try {
      const existingSpots =
        await this.touringPlanSpotRepository.findPlanSpotsByPlanId(
          params.planId
        )

      // SPOT/BREAKのみを対象に、既存の最大値の次を採番する（削除で番号が飛ぶため件数は使えない）
      const nextSortOrder =
        Math.max(
          -1,
          ...existingSpots
            .filter((s) => s.type === 'SPOT' || s.type === 'BREAK')
            .map((s) => s.sortOrder)
        ) + 1

      const spot = new TouringPlanSpotEntity({
        touringPlanSpotId: createTouringPlanSpotId(''),
        touringPlanId: params.planId,
        type: params.type,
        name: params.name ?? null,
        memo: params.memo ?? null,
        latitude: params.latitude ?? null,
        longitude: params.longitude ?? null,
        stayMinutes: params.stayMinutes ?? null,
        travelMinutesFromPrev: params.travelMinutesFromPrev ?? null,
        routeTypeFromPrev: params.routeTypeFromPrev ?? null,
        sortOrder: nextSortOrder,
      })

      const created = await this.touringPlanSpotRepository.createPlanSpot(spot)

      const spotsWithTimes = await computeTouringPlanSpotTimes(
        this.touringPlanSpotRepository,
        params.planId
      )
      const result = spotsWithTimes.find((s) => s.spot.id === created.id)
      if (!result) {
        throw new Error('登録したスポットの取得に失敗しました')
      }
      return result
    } catch (error) {
      if (error instanceof Error) {
        throw new ApiV1Error('INVALID_REQUEST', error.message)
      }
      throw error
    }
  }

  /**
   * プランのロケーション一覧（出発地→経由地・休憩→目的地）を取得する
   */
  public async getPlanSpots(
    planId: TouringPlanId,
    myUserBikeId: MyUserBikeId,
    userId: UserId
  ): Promise<TouringPlanSpotWithTimes[]> {
    await this._findPlanOrThrow(planId, myUserBikeId, userId)

    return await computeTouringPlanSpotTimes(
      this.touringPlanSpotRepository,
      planId
    )
  }

  /**
   * 経由地・休憩（SPOT/BREAK）を更新する
   */
  public async updatePlanSpot(
    params: UpdatePlanSpotParams
  ): Promise<TouringPlanSpotWithTimes> {
    await this._findPlanOrThrow(
      params.planId,
      params.myUserBikeId,
      params.userId
    )

    const existingSpot = await this.touringPlanSpotRepository.findPlanSpotById(
      params.spotId,
      params.planId
    )

    if (!existingSpot) {
      throw new ApiV1Error('NOT_FOUND', '指定されたスポットが見つかりません')
    }

    if (existingSpot.type !== 'SPOT' && existingSpot.type !== 'BREAK') {
      throw new ApiV1Error(
        'INVALID_REQUEST',
        '出発地・目的地はこのAPIから更新できません'
      )
    }

    try {
      const updatedSpot = new TouringPlanSpotEntity({
        touringPlanSpotId: existingSpot.id,
        touringPlanId: existingSpot.touringPlanId,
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
        stayMinutes:
          params.stayMinutes !== undefined
            ? params.stayMinutes
            : existingSpot.stayMinutes,
        travelMinutesFromPrev:
          params.travelMinutesFromPrev !== undefined
            ? params.travelMinutesFromPrev
            : existingSpot.travelMinutesFromPrev,
        routeTypeFromPrev:
          params.routeTypeFromPrev !== undefined
            ? params.routeTypeFromPrev
            : existingSpot.routeTypeFromPrev,
        sortOrder: existingSpot.sortOrder,
      })

      const updated =
        await this.touringPlanSpotRepository.updatePlanSpot(updatedSpot)

      const spotsWithTimes = await computeTouringPlanSpotTimes(
        this.touringPlanSpotRepository,
        params.planId
      )
      const result = spotsWithTimes.find((s) => s.spot.id === updated.id)
      if (!result) {
        throw new Error('更新したスポットの取得に失敗しました')
      }
      return result
    } catch (error) {
      if (error instanceof Error) {
        throw new ApiV1Error('INVALID_REQUEST', error.message)
      }
      throw error
    }
  }

  /**
   * 経由地・休憩（SPOT/BREAK）を削除する
   */
  public async deletePlanSpot(
    spotId: TouringPlanSpotId,
    planId: TouringPlanId,
    myUserBikeId: MyUserBikeId,
    userId: UserId
  ): Promise<void> {
    await this._findPlanOrThrow(planId, myUserBikeId, userId)

    const existingSpot = await this.touringPlanSpotRepository.findPlanSpotById(
      spotId,
      planId
    )

    if (!existingSpot) {
      throw new ApiV1Error('NOT_FOUND', '指定されたスポットが見つかりません')
    }

    if (existingSpot.type !== 'SPOT' && existingSpot.type !== 'BREAK') {
      throw new ApiV1Error(
        'INVALID_REQUEST',
        '出発地・目的地はこのAPIから削除できません'
      )
    }

    await this.touringPlanSpotRepository.deletePlanSpot(spotId, planId)
  }

  /**
   * 経由地・休憩（SPOT/BREAK）を並び替える
   */
  public async reorderPlanSpots(
    spotIds: TouringPlanSpotReorderRequest['spotIds'],
    planId: TouringPlanId,
    myUserBikeId: MyUserBikeId,
    userId: UserId
  ): Promise<void> {
    await this._findPlanOrThrow(planId, myUserBikeId, userId)

    // 並び替え対象は経由地・休憩のみ。他プランのIDの混入や過不足があれば拒否する
    const currentSpots =
      await this.touringPlanSpotRepository.findPlanSpotsByPlanId(planId)
    const middleSpotIds = currentSpots
      .filter((spot) => spot.type === 'SPOT' || spot.type === 'BREAK')
      .map((spot) => spot.id)
    if (!isSameIdSet(spotIds, middleSpotIds)) {
      throw new ApiV1Error(
        'INVALID_REQUEST',
        '並び替え対象のスポットが最新の状態と一致しません。画面を再読み込みしてください'
      )
    }

    await this.touringPlanSpotRepository.reorderPlanSpots(
      spotIds.map((id) => createTouringPlanSpotId(id)),
      planId
    )
  }

  /**
   * 出発地（START）を設定・更新・解除する
   *
   * @param params `null` を指定すると出発地を未設定に戻す
   */
  public async setStartSpot(
    planId: TouringPlanId,
    myUserBikeId: MyUserBikeId,
    userId: UserId,
    params: {
      latitude: number
      longitude: number
      name?: string | null
      memo?: string | null
    } | null
  ): Promise<TouringPlanSpotWithTimes | null> {
    await this._findPlanOrThrow(planId, myUserBikeId, userId)

    try {
      const result = await this.touringPlanSpotRepository.upsertSingletonSpot(
        planId,
        'START',
        params === null
          ? null
          : {
              name: params.name ?? null,
              memo: params.memo ?? null,
              latitude: params.latitude,
              longitude: params.longitude,
              travelMinutesFromPrev: null,
              routeTypeFromPrev: null,
            }
      )

      if (result === null) return null

      const spotsWithTimes = await computeTouringPlanSpotTimes(
        this.touringPlanSpotRepository,
        planId
      )
      const startSpotWithTimes = spotsWithTimes.find(
        (s) => s.spot.type === 'START'
      )
      if (!startSpotWithTimes) {
        throw new Error('設定した出発地の取得に失敗しました')
      }
      return startSpotWithTimes
    } catch (error) {
      if (error instanceof Error) {
        throw new ApiV1Error('INVALID_REQUEST', error.message)
      }
      throw error
    }
  }

  /**
   * 目的地（DESTINATION）を設定・更新・解除する
   *
   * @param params `null` を指定すると目的地を未設定に戻す
   */
  public async setDestinationSpot(
    planId: TouringPlanId,
    myUserBikeId: MyUserBikeId,
    userId: UserId,
    params: {
      latitude: number
      longitude: number
      name?: string | null
      memo?: string | null
      travelMinutesFromPrev?: number | null
      routeTypeFromPrev?: TouringPlanRouteType | null
    } | null
  ): Promise<TouringPlanSpotWithTimes | null> {
    await this._findPlanOrThrow(planId, myUserBikeId, userId)

    try {
      const result = await this.touringPlanSpotRepository.upsertSingletonSpot(
        planId,
        'DESTINATION',
        params === null
          ? null
          : {
              name: params.name ?? null,
              memo: params.memo ?? null,
              latitude: params.latitude,
              longitude: params.longitude,
              travelMinutesFromPrev: params.travelMinutesFromPrev ?? null,
              routeTypeFromPrev: params.routeTypeFromPrev ?? null,
            }
      )

      if (result === null) return null

      const spotsWithTimes = await computeTouringPlanSpotTimes(
        this.touringPlanSpotRepository,
        planId
      )
      const destinationSpotWithTimes = spotsWithTimes.find(
        (s) => s.spot.type === 'DESTINATION'
      )
      if (!destinationSpotWithTimes) {
        throw new Error('設定した目的地の取得に失敗しました')
      }
      return destinationSpotWithTimes
    } catch (error) {
      if (error instanceof Error) {
        throw new ApiV1Error('INVALID_REQUEST', error.message)
      }
      throw error
    }
  }

  /**
   * プランの存在確認（所有者チェック含む）
   */
  private async _findPlanOrThrow(
    planId: TouringPlanId,
    myUserBikeId: MyUserBikeId,
    userId: UserId
  ): Promise<TouringPlanEntity> {
    const myUserBike = await this.myUserBikeRepository.findMyUserBikeById(
      myUserBikeId,
      userId
    )

    if (!myUserBike) {
      throw new ApiV1Error('NOT_FOUND', '指定されたバイクが見つかりません')
    }

    const plan = await this.touringPlanRepository.findPlanById(
      planId,
      myUserBikeId
    )

    if (!plan) {
      throw new ApiV1Error(
        'NOT_FOUND',
        '指定されたツーリングプランが見つかりません'
      )
    }

    return plan
  }
}
