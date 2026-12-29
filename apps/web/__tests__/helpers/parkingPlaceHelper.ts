import { ParkingPlaceReportEntity } from '@repo/shared-domain'
import {
  createParkingPlaceId,
  createParkingPlaceReportId,
  createUserId,
  type ParkingConditions,
  type ParkingFailReason,
} from '@repo/shared-types'

/** 場所は全ユーザーで共有するため、テストごとに重ならない地点を使う */
export function createIsolatedLocation(): {
  latitude: number
  longitude: number
} {
  return {
    latitude: Number((-60 + Math.random() * 40).toFixed(5)),
    longitude: Number((-170 + Math.random() * 80).toFixed(5)),
  }
}

/** ユニットテスト用の報告を作る（既定は「400ccで置けた」） */
export function buildParkingReport(
  params: {
    userId?: string
    displacement?: number | null
    couldPark?: boolean
    failReasons?: ParkingFailReason[]
    visitedOn?: string
    conditions?: Partial<ParkingConditions>
  } = {}
): ParkingPlaceReportEntity {
  return new ParkingPlaceReportEntity({
    id: createParkingPlaceReportId('report'),
    placeId: createParkingPlaceId('place'),
    userId: createUserId(params.userId ?? 'user'),
    myUserBikeId: null,
    displacement: params.displacement === undefined ? 400 : params.displacement,
    couldPark: params.couldPark ?? true,
    failReasons: params.failReasons ?? [],
    conditions: {
      reservation: null,
      displacementLimit: null,
      roominess: null,
      isCovered: null,
      surface: null,
      hasEntranceStep: null,
      paymentType: null,
      canGroundLock: null,
      hasCamera: null,
      ...params.conditions,
    },
    comment: null,
    visitedOn: params.visitedOn ?? '2026-12-01',
    createdAt: new Date('2026-12-01T00:00:00Z'),
  })
}
