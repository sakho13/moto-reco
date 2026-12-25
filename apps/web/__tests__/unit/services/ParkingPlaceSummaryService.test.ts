import { describe, expect, test } from 'vitest'
import { ParkingPlaceSummaryService } from '@repo/shared-domain'
import { buildParkingReport } from '../../helpers/parkingPlaceHelper'

const TODAY = '2026-12-24'
const service = new ParkingPlaceSummaryService()

describe('ParkingPlaceSummaryService', () => {
  test('報告がなければ、条件も最終確認もない', () => {
    const summary = service.summarize([], TODAY)
    expect(summary.effectiveReports).toEqual([])
    expect(summary.lastVisitedOn).toBeNull()
    expect(summary.isStale).toBe(false)
    expect(Object.values(summary.conditions).every((v) => v === null)).toBe(
      true
    )
  })

  test('多数決で値を決め、答えた人数も返す', () => {
    const summary = service.summarize(
      [
        buildParkingReport({ userId: 'a', conditions: { isCovered: true } }),
        buildParkingReport({ userId: 'b', conditions: { isCovered: true } }),
        buildParkingReport({ userId: 'c', conditions: { isCovered: false } }),
        buildParkingReport({ userId: 'd' }),
      ],
      TODAY
    )
    expect(summary.conditions.isCovered).toEqual({
      value: true,
      agreedCount: 2,
      answeredCount: 3,
    })
    expect(summary.conditions.hasCamera).toBeNull()
  })

  test('同数のときは新しい報告の値を使う', () => {
    const summary = service.summarize(
      [
        buildParkingReport({
          userId: 'a',
          visitedOn: '2026-10-01',
          conditions: { isCovered: true },
        }),
        buildParkingReport({
          userId: 'b',
          visitedOn: '2026-11-01',
          conditions: { isCovered: false },
        }),
      ],
      TODAY
    )
    expect(summary.conditions.isCovered?.value).toBe(false)
  })

  test('駐車の予約は、多数決ではなく最も新しい回答で決める', () => {
    const summary = service.summarize(
      [
        buildParkingReport({
          userId: 'a',
          visitedOn: '2026-08-01',
          conditions: { reservation: 'NOT_REQUIRED' },
        }),
        buildParkingReport({
          userId: 'b',
          visitedOn: '2026-09-01',
          conditions: { reservation: 'NOT_REQUIRED' },
        }),
        buildParkingReport({
          userId: 'c',
          visitedOn: '2026-11-01',
          conditions: { reservation: 'REQUIRED' },
        }),
        buildParkingReport({ userId: 'd', visitedOn: '2026-12-01' }),
      ],
      TODAY
    )
    expect(summary.conditions.reservation).toEqual({
      value: 'REQUIRED',
      agreedCount: 1,
      answeredCount: 3,
    })
  })

  test.each([
    [null, 'REQUIRED'],
    ['NOT_REQUIRED', 'REQUIRED'],
    ['PARTIAL', 'PARTIAL'],
  ] as const)(
    '「予約制だった」で置けなかった報告は、予約の回答が %s なら %s とみなす',
    (reservation, expected) => {
      const summary = service.summarize(
        [
          buildParkingReport({
            couldPark: false,
            failReasons: ['RESERVATION_REQUIRED'],
            conditions: { reservation },
          }),
        ],
        TODAY
      )
      expect(summary.conditions.reservation?.value).toBe(expected)
    }
  )

  test('同じ人の報告は最新の1件だけを数える', () => {
    const summary = service.summarize(
      [
        buildParkingReport({
          userId: 'a',
          visitedOn: '2026-08-01',
          conditions: { isCovered: true },
        }),
        buildParkingReport({
          userId: 'a',
          visitedOn: '2026-09-01',
          conditions: { isCovered: true },
        }),
        buildParkingReport({
          userId: 'a',
          visitedOn: '2026-12-01',
          conditions: { isCovered: false },
        }),
      ],
      TODAY
    )
    expect(summary.effectiveReports).toHaveLength(1)
    expect(summary.conditions.isCovered).toEqual({
      value: false,
      agreedCount: 1,
      answeredCount: 1,
    })
  })

  test.each([
    ['2024-12-24', 1],
    ['2024-12-23', 0],
  ])('訪問日が%sの報告は、集計に%d件使う', (visitedOn, count) => {
    const summary = service.summarize(
      [buildParkingReport({ visitedOn })],
      TODAY
    )
    expect(summary.effectiveReports).toHaveLength(count)
  })

  test.each([
    ['2025-12-24', true],
    ['2025-12-25', false],
  ])('最終確認が%sなら、要確認は%s', (visitedOn, isStale) => {
    const summary = service.summarize(
      [buildParkingReport({ visitedOn })],
      TODAY
    )
    expect(summary.isStale).toBe(isStale)
  })

  test('うるう日の2年前は2月28日とする', () => {
    expect(service.getEffectiveSince('2028-02-29')).toBe('2026-02-28')
  })
})
