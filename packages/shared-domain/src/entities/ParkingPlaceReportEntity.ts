import type {
  MyUserBikeId,
  ParkingConditions,
  ParkingFailReason,
  ParkingPlaceId,
  ParkingPlaceReportId,
  ParkingReservation,
  UserId,
} from '@repo/shared-types'
import { ApiV1Error } from '../errors/ApiV1Error'

export type ParkingPlaceReport = {
  id: ParkingPlaceReportId
  placeId: ParkingPlaceId
  userId: UserId
  myUserBikeId: MyUserBikeId | null
  /** 報告したときの愛車の排気量 */
  displacement: number | null
  couldPark: boolean
  failReasons: ParkingFailReason[]
  conditions: ParkingConditions
  comment: string | null
  /** 訪問日（JST の暦日。YYYY-MM-DD） */
  visitedOn: string
  createdAt: Date
}

/**
 * 1人が1回訪れたときの「置けた / 置けなかった」の報告
 */
export class ParkingPlaceReportEntity {
  constructor(private readonly _value: ParkingPlaceReport) {
    if (_value.couldPark === _value.failReasons.length > 0) {
      throw new ApiV1Error(
        'INVALID_REQUEST',
        _value.couldPark
          ? '置けなかった理由は、置けなかったときだけ指定できます'
          : '置けなかった理由を1つ以上選んでください'
      )
    }
  }

  public get id(): ParkingPlaceReportId {
    return this._value.id
  }

  public get userId(): UserId {
    return this._value.userId
  }

  public get displacement(): number | null {
    return this._value.displacement
  }

  public get couldPark(): boolean {
    return this._value.couldPark
  }

  public get failReasons(): readonly ParkingFailReason[] {
    return this._value.failReasons
  }

  public get conditions(): ParkingConditions {
    return this._value.conditions
  }

  /**
   * この報告から分かる駐車の予約
   *
   * @remarks
   * 「予約制だった」を理由に選んだ報告は、条件に答えていなくても必要とみなす。
   */
  public get answeredReservation(): ParkingReservation | null {
    const { reservation } = this._value.conditions
    return this._value.failReasons.includes('RESERVATION_REQUIRED') &&
      reservation !== 'PARTIAL'
      ? 'REQUIRED'
      : reservation
  }

  public get comment(): string | null {
    return this._value.comment
  }

  public get visitedOn(): string {
    return this._value.visitedOn
  }

  public get createdAt(): Date {
    return this._value.createdAt
  }

  public toJson(): ParkingPlaceReport {
    return { ...this._value }
  }
}
