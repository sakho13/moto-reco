import type {
  ParkingPlaceFlagReason,
  ParkingPlaceId,
  ParkingPlaceKind,
  ParkingPlaceReportId,
  UserId,
} from '@repo/shared-types'
import type { ParkingPlaceEntity } from '../entities/ParkingPlaceEntity'
import type { ParkingPlaceReportEntity } from '../entities/ParkingPlaceReportEntity'
import type { GeoBounds } from '../services/geoDistance'

export type ParkingPlaceWithReports = {
  place: ParkingPlaceEntity
  reports: ParkingPlaceReportEntity[]
}

/**
 * 駐車場・宿泊施設のリポジトリ
 *
 * @remarks
 * 場所を返すメソッドは、非表示・削除済みの場所を含めない。
 */
export interface IParkingPlaceRepository {
  /**
   * 範囲内の場所を、訪問日が `reportsSince` 以降の報告と一緒に取得する
   */
  findPlacesWithReports(params: {
    bounds: GeoBounds
    kind?: ParkingPlaceKind
    reportsSince: string
  }): Promise<ParkingPlaceWithReports[]>

  /** 範囲内の場所を取得する */
  findPlaces(params: {
    bounds: GeoBounds
    kind: ParkingPlaceKind
  }): Promise<ParkingPlaceEntity[]>

  findPlaceById(placeId: ParkingPlaceId): Promise<ParkingPlaceEntity | null>

  /** 場所のすべての報告を、訪問日の新しい順に取得する */
  findReports(placeId: ParkingPlaceId): Promise<ParkingPlaceReportEntity[]>

  createPlace(
    place: ParkingPlaceEntity,
    createdByUserId: UserId
  ): Promise<ParkingPlaceId>

  createReport(report: ParkingPlaceReportEntity): Promise<ParkingPlaceReportId>

  /**
   * 自分の報告を削除する
   *
   * @returns 削除した場合は true。自分の報告が見つからなければ false
   */
  deleteReport(params: {
    reportId: ParkingPlaceReportId
    placeId: ParkingPlaceId
    userId: UserId
  }): Promise<boolean>

  countPlacesCreatedSince(userId: UserId, since: Date): Promise<number>
  countReportsCreatedSince(userId: UserId, since: Date): Promise<number>

  hasFlag(placeId: ParkingPlaceId, userId: UserId): Promise<boolean>
  createFlag(params: {
    placeId: ParkingPlaceId
    userId: UserId
    reason: ParkingPlaceFlagReason
    note: string | null
  }): Promise<void>
  /** 運営が対応していない通報の件数 */
  countUnresolvedFlags(placeId: ParkingPlaceId): Promise<number>
  hidePlace(placeId: ParkingPlaceId): Promise<void>

  /** ユーザーの行をロックし、件数の確認から登録までを直列にする（トランザクション内で呼ぶ） */
  lockUser(userId: UserId): Promise<void>
  /** 場所の行をロックし、通報の件数の確認までを直列にする（トランザクション内で呼ぶ） */
  lockPlace(placeId: ParkingPlaceId): Promise<void>
}
