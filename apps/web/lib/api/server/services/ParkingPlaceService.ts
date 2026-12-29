import {
  ApiV1Error,
  addDaysToDateOnly,
  calculateDistanceMeters,
  calculateGeoBounds,
  type IMyUserBikeRepository,
  type IParkingPlaceRepository,
  ParkingFitJudgementService,
  ParkingPlaceEntity,
  ParkingPlaceReportEntity,
  type ParkingPlaceSummary,
  ParkingPlaceSummaryService,
  toDisplacementClass,
  toJstDateOnly,
} from '@repo/shared-domain'
import {
  type ApiResponseParkingPlaceDetail,
  type ApiResponseParkingPlaceListItem,
  type ApiResponseParkingPlaceSearch,
  type ApiResponseParkingReportItem,
  type ApiResponseParkingReportSummary,
  createMyUserBikeId,
  createParkingPlaceId,
  createParkingPlaceReportId,
  type ParkingPlaceCreateRequest,
  type ParkingPlaceDuplicateDetails,
  type ParkingPlaceFlagRequest,
  type ParkingPlaceId,
  type ParkingPlaceReportId,
  type ParkingPlaceSearchQuery,
  type ParkingReportCreateRequest,
  type ParkingReservation,
  type UserId,
} from '@repo/shared-types'
import { getCurrentDate } from '@repo/shared-utils'

/** 一度に返す場所の最大件数 */
const SEARCH_MAX_PLACES = 100
/** 詳細で返す報告の最大件数 */
const DETAIL_MAX_REPORTS = 20
/** この距離（メートル）以内に同じ種類の場所があれば、登録前に確認する */
const DUPLICATE_RADIUS_METERS = 30
/** この人数から通報されたら非表示にする */
const HIDE_FLAG_COUNT = 3
/** 報告できる訪問日の古さ（日） */
const REPORT_MAX_AGE_DAYS = 365
/** 1ユーザーが24時間に登録・報告できる件数 */
const DAILY_LIMITS = { PLACE: 20, REPORT: 30 } as const
const DAY_MS = 24 * 60 * 60 * 1000

/**
 * 駐車場・宿泊施設の検索・登録・報告・通報を扱うサービス
 *
 * @remarks
 * 場所の条件・愛車で置けるかどうかは、保存せず報告から読み取るたびに計算する。
 * 登録・報告・通報は、件数の確認と書き込みを直列にするためトランザクション内で呼ぶこと。
 */
export class ParkingPlaceService {
  constructor(
    private readonly _parkingPlaceRepository: IParkingPlaceRepository,
    private readonly _myUserBikeRepository: IMyUserBikeRepository,
    private readonly _summaryService: ParkingPlaceSummaryService = new ParkingPlaceSummaryService(),
    private readonly _fitService: ParkingFitJudgementService = new ParkingFitJudgementService()
  ) {}

  /**
   * 周辺の場所を近い順に検索する（最大100件）
   *
   * @throws ApiV1Error 自分の愛車でない場合(FORBIDDEN)
   */
  public async search(
    userId: UserId,
    query: ParkingPlaceSearchQuery
  ): Promise<ApiResponseParkingPlaceSearch> {
    const displacement = await this.getDisplacement(query.myUserBikeId, userId)
    const center = { latitude: query.lat, longitude: query.lng }
    const today = toJstDateOnly(getCurrentDate())
    const candidates = await this._parkingPlaceRepository.findPlacesWithReports(
      {
        bounds: calculateGeoBounds(center, query.radius),
        kind: query.kind,
        reportsSince: this._summaryService.getEffectiveSince(today),
      }
    )

    const matched = candidates
      .map(({ place, reports }): ApiResponseParkingPlaceListItem => {
        const summary = this._summaryService.summarize(reports, today)
        return {
          placeId: place.id,
          kind: place.kind,
          name: place.name,
          latitude: place.latitude,
          longitude: place.longitude,
          distanceMeters: Math.round(calculateDistanceMeters(center, place)),
          fit:
            displacement === null
              ? null
              : this._fitService.judge(summary, displacement).fit,
          isAllDay: place.isAllDay,
          isCovered: summary.conditions.isCovered?.value ?? null,
          canGroundLock: summary.conditions.canGroundLock?.value ?? null,
          lodgingParkingLocation: place.lodgingParkingLocation,
          reservation: this.resolveReservation(place, summary),
          summary: this.toSummaryResponse(summary),
        }
      })
      .filter(
        (item) =>
          item.distanceMeters <= query.radius &&
          (!query.covered || item.isCovered === true) &&
          (!query.allDay || item.isAllDay === true) &&
          (!query.groundLock || item.canGroundLock === true) &&
          (!query.noReservation || item.reservation !== 'REQUIRED')
      )
      .sort((a, b) => a.distanceMeters - b.distanceMeters)

    const places = query.fitOnly
      ? matched.filter((item) => item.fit !== 'NOT_FIT')
      : matched

    return {
      places: places.slice(0, SEARCH_MAX_PLACES),
      excludedNotFitCount: matched.length - places.length,
    }
  }

  /**
   * 場所の詳細を取得する
   *
   * @remarks
   * 投稿者は返さない。ほかの人の報告は、訪問日を年月まで、排気量を区分までにする。
   *
   * @throws ApiV1Error 場所が見つからない場合(NOT_FOUND)、自分の愛車でない場合(FORBIDDEN)
   */
  public async getDetail(params: {
    placeId: ParkingPlaceId
    userId: UserId
    myUserBikeId?: string
  }): Promise<ApiResponseParkingPlaceDetail> {
    const { placeId, userId } = params
    const place = await this.getPlaceOrThrow(placeId)
    const [displacement, reports, isFlaggedByMe] = await Promise.all([
      this.getDisplacement(params.myUserBikeId, userId),
      this._parkingPlaceRepository.findReports(placeId),
      this._parkingPlaceRepository.hasFlag(placeId, userId),
    ])

    const summary = this._summaryService.summarize(
      reports,
      toJstDateOnly(getCurrentDate())
    )
    const judgement =
      displacement === null
        ? null
        : this._fitService.judge(summary, displacement)
    const { id, ...value } = place.toJson()

    return {
      ...value,
      placeId: id,
      reservation: this.resolveReservation(place, summary),
      fit: judgement?.fit ?? null,
      fitReason: judgement?.reason ?? null,
      summary: this.toSummaryResponse(summary),
      conditions: summary.conditions,
      reports: reports
        .slice(0, DETAIL_MAX_REPORTS)
        .map((report) => this.toReportResponse(report, userId)),
      isFlaggedByMe,
    }
  }

  /**
   * 場所を登録する
   *
   * @throws ApiV1Error 近くに同じ種類の場所がある場合(CONFLICT)、
   * 1日の上限に達している場合(TOO_MANY_REQUESTS)
   */
  public async createPlace(
    userId: UserId,
    input: Omit<ParkingPlaceCreateRequest, 'report'>
  ): Promise<ParkingPlaceId> {
    const { force, ...value } = input
    const place = new ParkingPlaceEntity({
      ...value,
      id: createParkingPlaceId(''),
    })

    await this._parkingPlaceRepository.lockUser(userId)
    this.assertDailyLimit(
      await this._parkingPlaceRepository.countPlacesCreatedSince(
        userId,
        this.getDailyWindowStart()
      ),
      DAILY_LIMITS.PLACE,
      '場所の登録'
    )
    if (!force) await this.assertNoDuplicate(place)

    return this._parkingPlaceRepository.createPlace(place, userId)
  }

  /**
   * 「置けた / 置けなかった」を報告する
   *
   * @throws ApiV1Error 自分の愛車でない場合(FORBIDDEN)、場所が見つからない場合(NOT_FOUND)、
   * 訪問日が範囲外の場合(VALIDATION_ERROR)、1日の上限に達している場合(TOO_MANY_REQUESTS)
   */
  public async createReport(
    userId: UserId,
    placeId: ParkingPlaceId,
    input: ParkingReportCreateRequest
  ): Promise<ParkingPlaceReportId> {
    const now = getCurrentDate()
    this.assertVisitedOn(input.visitedOn, toJstDateOnly(now))
    await this.getPlaceOrThrow(placeId)

    const { myUserBikeId, couldPark, failReasons, comment, visitedOn } = input
    const report = new ParkingPlaceReportEntity({
      id: createParkingPlaceReportId(''),
      placeId,
      userId,
      myUserBikeId: myUserBikeId ? createMyUserBikeId(myUserBikeId) : null,
      displacement: await this.getDisplacement(
        myUserBikeId ?? undefined,
        userId
      ),
      couldPark,
      failReasons,
      conditions: {
        reservation: input.reservation,
        displacementLimit: input.displacementLimit,
        roominess: input.roominess,
        isCovered: input.isCovered,
        surface: input.surface,
        hasEntranceStep: input.hasEntranceStep,
        paymentType: input.paymentType,
        canGroundLock: input.canGroundLock,
        hasCamera: input.hasCamera,
      },
      comment,
      visitedOn,
      createdAt: now,
    })

    await this._parkingPlaceRepository.lockUser(userId)
    this.assertDailyLimit(
      await this._parkingPlaceRepository.countReportsCreatedSince(
        userId,
        this.getDailyWindowStart()
      ),
      DAILY_LIMITS.REPORT,
      '報告'
    )
    return this._parkingPlaceRepository.createReport(report)
  }

  /**
   * 自分の報告を削除する
   *
   * @throws ApiV1Error 自分の報告が見つからない場合(NOT_FOUND)
   */
  public async deleteReport(params: {
    placeId: ParkingPlaceId
    reportId: ParkingPlaceReportId
    userId: UserId
  }): Promise<void> {
    const isDeleted = await this._parkingPlaceRepository.deleteReport(params)
    if (!isDeleted) {
      throw new ApiV1Error('NOT_FOUND', '報告が見つかりません')
    }
  }

  /**
   * 場所の問題を通報する。3人から通報された場所は非表示にする
   *
   * @throws ApiV1Error 場所が見つからない場合(NOT_FOUND)、
   * 通報済みの場合(CONFLICT)
   */
  public async flagPlace(
    userId: UserId,
    placeId: ParkingPlaceId,
    input: ParkingPlaceFlagRequest
  ): Promise<void> {
    await this._parkingPlaceRepository.lockPlace(placeId)
    await this.getPlaceOrThrow(placeId)
    if (await this._parkingPlaceRepository.hasFlag(placeId, userId)) {
      throw new ApiV1Error('CONFLICT', 'この場所の問題は報告済みです')
    }

    await this._parkingPlaceRepository.createFlag({
      placeId,
      userId,
      ...input,
    })
    const flagCount = await this._parkingPlaceRepository.countFlags(placeId)
    if (flagCount >= HIDE_FLAG_COUNT) {
      await this._parkingPlaceRepository.hidePlace(placeId)
    }
  }

  /** 愛車の排気量を返す。愛車の指定がない、または排気量が未登録なら null */
  private async getDisplacement(
    myUserBikeId: string | undefined,
    userId: UserId
  ): Promise<number | null> {
    if (!myUserBikeId) return null
    const bike = await this._myUserBikeRepository.findMyUserBikeDetail(
      createMyUserBikeId(myUserBikeId),
      userId
    )
    if (!bike) {
      throw new ApiV1Error('FORBIDDEN', 'この愛車は使用できません')
    }
    return bike.displacement > 0 ? bike.displacement : null
  }

  private async getPlaceOrThrow(
    placeId: ParkingPlaceId
  ): Promise<ParkingPlaceEntity> {
    const place = await this._parkingPlaceRepository.findPlaceById(placeId)
    if (!place) {
      throw new ApiV1Error('NOT_FOUND', '場所が見つかりません')
    }
    return place
  }

  private assertVisitedOn(visitedOn: string, today: string): void {
    if (visitedOn > today) {
      throw new ApiV1Error(
        'VALIDATION_ERROR',
        '訪問日は今日以前の日付を指定してください'
      )
    }
    if (visitedOn < addDaysToDateOnly(today, -REPORT_MAX_AGE_DAYS)) {
      throw new ApiV1Error(
        'VALIDATION_ERROR',
        '訪問日は1年以内の日付を指定してください'
      )
    }
  }

  private assertDailyLimit(count: number, limit: number, label: string): void {
    if (count >= limit) {
      throw new ApiV1Error(
        'TOO_MANY_REQUESTS',
        `${label}は1日${limit}件までです。時間をおいてからお試しください`
      )
    }
  }

  private async assertNoDuplicate(place: ParkingPlaceEntity): Promise<void> {
    const neighbors = await this._parkingPlaceRepository.findPlaces({
      bounds: calculateGeoBounds(place, DUPLICATE_RADIUS_METERS),
      kind: place.kind,
    })
    const candidates = neighbors
      .map((neighbor) => ({
        placeId: neighbor.id,
        name: neighbor.name,
        distanceMeters: Math.round(calculateDistanceMeters(place, neighbor)),
      }))
      .filter(({ distanceMeters }) => distanceMeters <= DUPLICATE_RADIUS_METERS)
      .sort((a, b) => a.distanceMeters - b.distanceMeters)
    if (candidates.length === 0) return

    const details: ParkingPlaceDuplicateDetails = { candidates }
    throw new ApiV1Error(
      'CONFLICT',
      'すぐ近くに登録済みの場所があります',
      details
    )
  }

  private getDailyWindowStart(): Date {
    return new Date(getCurrentDate().getTime() - DAY_MS)
  }

  /** 報告があれば最も新しい回答を、なければ登録時の値を使う */
  private resolveReservation(
    place: ParkingPlaceEntity,
    summary: ParkingPlaceSummary
  ): ParkingReservation | null {
    return summary.conditions.reservation?.value ?? place.reservation
  }

  private toSummaryResponse(
    summary: ParkingPlaceSummary
  ): ApiResponseParkingReportSummary {
    return {
      reporterCount: summary.effectiveReports.length,
      lastReportedMonth: summary.lastVisitedOn?.slice(0, 7) ?? null,
      isStale: summary.isStale,
    }
  }

  private toReportResponse(
    report: ParkingPlaceReportEntity,
    userId: UserId
  ): ApiResponseParkingReportItem {
    const isMine = report.userId === userId
    return {
      reportId: report.id,
      couldPark: report.couldPark,
      failReasons: [...report.failReasons],
      displacementClass:
        report.displacement === null
          ? null
          : toDisplacementClass(report.displacement),
      comment: report.comment,
      visitedMonth: report.visitedOn.slice(0, 7),
      visitedOn: isMine ? report.visitedOn : null,
      isMine,
    }
  }
}
