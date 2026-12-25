import type {
  LodgingParkingLocation,
  ParkingPlaceId,
  ParkingPlaceKind,
  ParkingReservation,
} from '@repo/shared-types'
import { ApiV1Error } from '../errors/ApiV1Error'

export type ParkingPlace = {
  id: ParkingPlaceId
  kind: ParkingPlaceKind
  name: string
  address: string | null
  latitude: number
  longitude: number
  isAllDay: boolean | null
  feeNote: string | null
  capacity: number | null
  lodgingParkingLocation: LodgingParkingLocation | null
  /** 登録時の駐車の予約。報告があれば報告の値を優先する */
  reservation: ParkingReservation | null
}

/**
 * ユーザーみんなで共有する駐車場・宿泊施設のエンティティ
 */
export class ParkingPlaceEntity {
  constructor(private readonly _value: ParkingPlace) {
    if (_value.name.trim().length === 0) {
      throw new ApiV1Error('INVALID_REQUEST', '名前は必須です')
    }
    if (Math.abs(_value.latitude) > 90 || Math.abs(_value.longitude) > 180) {
      throw new ApiV1Error('INVALID_REQUEST', '位置が正しくありません')
    }
    if (_value.kind !== 'LODGING' && _value.lodgingParkingLocation !== null) {
      throw new ApiV1Error(
        'INVALID_REQUEST',
        '駐車場所は宿泊施設のときだけ指定できます'
      )
    }
  }

  public get id(): ParkingPlaceId {
    return this._value.id
  }

  public get kind(): ParkingPlaceKind {
    return this._value.kind
  }

  public get name(): string {
    return this._value.name
  }

  public get latitude(): number {
    return this._value.latitude
  }

  public get longitude(): number {
    return this._value.longitude
  }

  public get isAllDay(): boolean | null {
    return this._value.isAllDay
  }

  public get lodgingParkingLocation(): LodgingParkingLocation | null {
    return this._value.lodgingParkingLocation
  }

  public get reservation(): ParkingReservation | null {
    return this._value.reservation
  }

  public toJson(): ParkingPlace {
    return { ...this._value }
  }
}
