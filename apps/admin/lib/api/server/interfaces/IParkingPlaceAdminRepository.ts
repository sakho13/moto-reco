import type { GeoCoordinate } from '@repo/shared-domain'
import type { ParkingPlaceFields, ParkingPlaceKind } from '@repo/shared-types'

export type NearbyCandidate = GeoCoordinate & {
  id: string
  name: string
  kind: ParkingPlaceKind
}

export interface IParkingPlaceAdminRepository {
  /**
   * 指定した場所のどれかと種類が同じで、近くにある登録済みの場所を取得する
   *
   * @remarks
   * 四角い範囲で大まかに絞ったもの。実際の距離は呼び出し側で確かめること。
   * アプリに出ていない場所（非表示・削除済み）は含めない。
   */
  findNearbyCandidates(
    places: (GeoCoordinate & { kind: ParkingPlaceKind })[]
  ): Promise<NearbyCandidate[]>

  /**
   * 場所をまとめて登録する
   *
   * @returns 登録件数
   */
  createPlaces(
    places: ParkingPlaceFields[],
    createdByUserId: string
  ): Promise<number>
}
