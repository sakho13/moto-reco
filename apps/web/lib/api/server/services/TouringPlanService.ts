import {
  ApiV1Error,
  type IMyUserBikeRepository,
  type ITouringPlanRepository,
  type ITouringPlanSpotRepository,
  type ITouringRepository,
  type TouringEntity,
  TouringPlanEntity,
  TouringPlanSpotEntity,
  type UserEntity,
} from '@repo/shared-domain'
import {
  createTouringPlanId,
  createTouringPlanSpotId,
  type MyUserBikeId,
  type TouringId,
  type TouringPlanId,
  type TouringPlanRouteType,
  type UserId,
} from '@repo/shared-types'
import {
  computeTouringPlanSpotTimes,
  getPlannedTotalMinutes,
  type TouringPlanSpotWithTimes,
  withTouringPlanSpotTimes,
} from './computeTouringPlanSpotTimes'

type LocationParams = {
  latitude: number
  longitude: number
  name?: string
  memo?: string
}

type RegisterPlanParams = {
  myUserBikeId: MyUserBikeId
  user: UserEntity
  title: string
  startLocation?: LocationParams | null
  destinationLocation?:
    | (LocationParams & {
        travelMinutesFromPrev?: number
        routeTypeFromPrev?: TouringPlanRouteType
      })
    | null
}

type UpdatePlanParams = {
  planId: TouringPlanId
  myUserBikeId: MyUserBikeId
  userId: UserId
  title?: string
}

export type TouringPlanDetail = {
  plan: TouringPlanEntity
  startSpot: TouringPlanSpotWithTimes | null
  destinationSpot: TouringPlanSpotWithTimes | null
  touringIds: TouringId[]
}

/**
 * ツーリングプラン（再利用可能なルートテンプレート）に関する
 * ビジネスロジックを実装するサービス
 */
export class TouringPlanService {
  constructor(
    private touringPlanRepository: ITouringPlanRepository,
    private touringPlanSpotRepository: ITouringPlanSpotRepository,
    private touringRepository: ITouringRepository,
    private myUserBikeRepository: IMyUserBikeRepository
  ) {}

  /**
   * ツーリングプランを新規登録する
   *
   * @remarks
   * `startLocation`/`destinationLocation` を指定した場合、プラン作成と
   * 同一トランザクションで `START`/`DESTINATION` スポットも作成する。
   */
  public async registerPlan(params: RegisterPlanParams): Promise<{
    plan: TouringPlanEntity
    startSpot: TouringPlanSpotWithTimes | null
    destinationSpot: TouringPlanSpotWithTimes | null
  }> {
    const myUserBike = await this.myUserBikeRepository.findMyUserBikeById(
      params.myUserBikeId,
      params.user.id
    )

    if (!myUserBike) {
      throw new ApiV1Error('NOT_FOUND', '指定されたバイクが見つかりません')
    }

    const limits = params.user.limits
    if (limits.touringPlan !== null) {
      const count = await this.touringPlanRepository.countPlans(
        params.myUserBikeId
      )
      if (limits.isOver('touringPlan', count)) {
        throw new ApiV1Error(
          'INVALID_REQUEST',
          limits.limitMessage('touringPlan')
        )
      }
    }

    try {
      const plan = new TouringPlanEntity({
        touringPlanId: createTouringPlanId(''),
        myUserBikeId: params.myUserBikeId,
        title: params.title,
        // createdAt/updatedAtはプレースホルダー。リポジトリ作成後の戻り値で実値に置き換わる
        createdAt: new Date(0),
        updatedAt: new Date(0),
      })

      const createdPlan = await this.touringPlanRepository.createPlan(plan)

      let createdStartSpot: TouringPlanSpotEntity | null = null
      if (params.startLocation) {
        const spot = new TouringPlanSpotEntity({
          touringPlanSpotId: createTouringPlanSpotId(''),
          touringPlanId: createdPlan.id,
          type: 'START',
          name: params.startLocation.name ?? null,
          memo: params.startLocation.memo ?? null,
          latitude: params.startLocation.latitude,
          longitude: params.startLocation.longitude,
          stayMinutes: null,
          travelMinutesFromPrev: null,
          routeTypeFromPrev: null,
          sortOrder: 0,
        })
        createdStartSpot =
          await this.touringPlanSpotRepository.createPlanSpot(spot)
      }

      let createdDestinationSpot: TouringPlanSpotEntity | null = null
      if (params.destinationLocation) {
        const spot = new TouringPlanSpotEntity({
          touringPlanSpotId: createTouringPlanSpotId(''),
          touringPlanId: createdPlan.id,
          type: 'DESTINATION',
          name: params.destinationLocation.name ?? null,
          memo: params.destinationLocation.memo ?? null,
          latitude: params.destinationLocation.latitude,
          longitude: params.destinationLocation.longitude,
          stayMinutes: null,
          travelMinutesFromPrev:
            params.destinationLocation.travelMinutesFromPrev ?? null,
          routeTypeFromPrev:
            params.destinationLocation.routeTypeFromPrev ?? null,
          sortOrder: 9999,
        })
        createdDestinationSpot =
          await this.touringPlanSpotRepository.createPlanSpot(spot)
      }

      const spotsWithTimes = await computeTouringPlanSpotTimes(
        this.touringPlanSpotRepository,
        createdPlan.id
      )

      const startSpot = createdStartSpot
        ? (spotsWithTimes.find((s) => s.spot.type === 'START') ?? null)
        : null
      const destinationSpot = createdDestinationSpot
        ? (spotsWithTimes.find((s) => s.spot.type === 'DESTINATION') ?? null)
        : null

      return { plan: createdPlan, startSpot, destinationSpot }
    } catch (error) {
      if (error instanceof Error) {
        throw new ApiV1Error('INVALID_REQUEST', error.message)
      }
      throw error
    }
  }

  /**
   * プラン一覧を取得する
   *
   * @remarks
   * 一覧の行に必要な地点の要約、予定の長さ、開始されたツーリングの件数も合わせて返す。
   */
  public async getPlans(
    myUserBikeId: MyUserBikeId,
    userId: UserId
  ): Promise<
    {
      plan: TouringPlanEntity
      startSpot: TouringPlanSpotEntity | null
      destinationSpot: TouringPlanSpotEntity | null
      stops: TouringPlanSpotEntity[]
      plannedMinutes: number | null
      touringCount: number
    }[]
  > {
    const myUserBike = await this.myUserBikeRepository.findMyUserBikeById(
      myUserBikeId,
      userId
    )

    if (!myUserBike) {
      throw new ApiV1Error('NOT_FOUND', '指定されたバイクが見つかりません')
    }

    const plans = await this.touringPlanRepository.findPlans(myUserBikeId)
    const planIds = plans.map((plan) => plan.id)
    const [spots, touringCounts] = await Promise.all([
      this.touringPlanSpotRepository.findPlanSpotsByPlanIds(planIds),
      this.touringRepository.countTouringsByPlanIds(planIds),
    ])

    return plans.map((plan) => {
      const spotsWithTimes = withTouringPlanSpotTimes(
        spots.filter((spot) => spot.touringPlanId === plan.id)
      )
      const ordered = spotsWithTimes.map(({ spot }) => spot)

      return {
        plan,
        startSpot: ordered.find((spot) => spot.type === 'START') ?? null,
        destinationSpot:
          ordered.find((spot) => spot.type === 'DESTINATION') ?? null,
        stops: ordered.filter(
          (spot) => spot.type === 'SPOT' || spot.type === 'BREAK'
        ),
        plannedMinutes: getPlannedTotalMinutes(spotsWithTimes),
        touringCount: touringCounts.get(plan.id) ?? 0,
      }
    })
  }

  /**
   * プラン詳細を取得する
   *
   * @remarks
   * 出発地・目的地に加え、このプランから開始されたツーリングのID一覧
   * (`touringIds`) も合わせて返す。
   */
  public async getPlanById(
    planId: TouringPlanId,
    myUserBikeId: MyUserBikeId,
    userId: UserId
  ): Promise<TouringPlanDetail> {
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

    const [spotsWithTimes, tourings] = await Promise.all([
      computeTouringPlanSpotTimes(this.touringPlanSpotRepository, planId),
      this.touringRepository.findTouringsByPlanId(planId),
    ])

    const startSpot =
      spotsWithTimes.find((s) => s.spot.type === 'START') ?? null
    const destinationSpot =
      spotsWithTimes.find((s) => s.spot.type === 'DESTINATION') ?? null

    return {
      plan,
      startSpot,
      destinationSpot,
      touringIds: tourings.map((t: TouringEntity) => t.id),
    }
  }

  /**
   * プランのタイトルを更新する
   *
   * @remarks
   * 位置情報の更新は専用エンドポイント
   * (`setStartSpot`/`setDestinationSpot`)経由で行う。
   */
  public async updatePlan(
    params: UpdatePlanParams
  ): Promise<TouringPlanEntity> {
    const myUserBike = await this.myUserBikeRepository.findMyUserBikeById(
      params.myUserBikeId,
      params.userId
    )

    if (!myUserBike) {
      throw new ApiV1Error('NOT_FOUND', '指定されたバイクが見つかりません')
    }

    const existingPlan = await this.touringPlanRepository.findPlanById(
      params.planId,
      params.myUserBikeId
    )

    if (!existingPlan) {
      throw new ApiV1Error(
        'NOT_FOUND',
        '指定されたツーリングプランが見つかりません'
      )
    }

    try {
      const updatedPlan = new TouringPlanEntity({
        touringPlanId: existingPlan.id,
        myUserBikeId: existingPlan.myUserBikeId,
        title: params.title ?? existingPlan.title,
        createdAt: existingPlan.createdAt,
        updatedAt: existingPlan.updatedAt,
      })

      return await this.touringPlanRepository.updatePlan(updatedPlan)
    } catch (error) {
      if (error instanceof Error) {
        throw new ApiV1Error('INVALID_REQUEST', error.message)
      }
      throw error
    }
  }

  /**
   * プランを削除する
   */
  public async deletePlan(
    planId: TouringPlanId,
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

    const existingPlan = await this.touringPlanRepository.findPlanById(
      planId,
      myUserBikeId
    )

    if (!existingPlan) {
      throw new ApiV1Error(
        'NOT_FOUND',
        '指定されたツーリングプランが見つかりません'
      )
    }

    await this.touringPlanRepository.deletePlan(planId, myUserBikeId)
  }
}
