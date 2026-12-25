import { describe, expect, test } from 'vitest'
import {
  ParkingFitJudgementService,
  type ParkingPlaceReportEntity,
  ParkingPlaceSummaryService,
  toDisplacementClass,
} from '@repo/shared-domain'
import type { ParkingFailReason } from '@repo/shared-types'
import { buildParkingReport } from '../../helpers/parkingPlaceHelper'

const summaryService = new ParkingPlaceSummaryService()
const fitService = new ParkingFitJudgementService()

const judge = (reports: ParkingPlaceReportEntity[], displacement = 400) =>
  fitService.judge(
    summaryService.summarize(reports, '2026-12-24'),
    displacement
  )

const failed = (
  failReason: ParkingFailReason,
  displacement: number | null,
  extra: Parameters<typeof buildParkingReport>[0] = {}
) =>
  buildParkingReport({
    couldPark: false,
    failReasons: [failReason],
    displacement,
    ...extra,
  })

describe('ParkingFitJudgementService', () => {
  test('報告がなければ UNKNOWN', () => {
    expect(judge([]).fit).toBe('UNKNOWN')
  })

  test.each([
    [400, 'PARKED'],
    [1000, 'PARKED'],
    [250, 'UNKNOWN'],
    [null, 'UNKNOWN'],
  ])('%sccで置けた報告だけなら、400ccでは%s', (displacement, fit) => {
    expect(judge([buildParkingReport({ displacement })]).fit).toBe(fit)
  })

  test.each([
    ['MOPED_ONLY', 50, 'LIKELY'],
    ['MOPED_ONLY', 51, 'NOT_FIT'],
    ['UP_TO_125', 125, 'LIKELY'],
    ['UP_TO_125', 126, 'NOT_FIT'],
    ['UP_TO_250', 250, 'LIKELY'],
    ['UP_TO_250', 251, 'NOT_FIT'],
    ['NO_LIMIT', 1800, 'LIKELY'],
  ] as const)('上限が%sのとき、%dccは%s', (displacementLimit, cc, fit) => {
    const report = buildParkingReport({
      displacement: 10,
      conditions: { displacementLimit },
    })
    expect(judge([report], cc).fit).toBe(fit)
  })

  test.each(['MOPED_ONLY', 'SIZE_LIMIT', 'TOO_NARROW'] as const)(
    '「%s」で置けなかった報告は、自分以下の排気量のときだけ使う',
    (reason) => {
      expect(judge([failed(reason, 400)]).fit).toBe('NOT_FIT')
      expect(judge([failed(reason, 250)]).fit).toBe('NOT_FIT')
      expect(judge([failed(reason, 1000)]).fit).toBe('UNKNOWN')
      expect(judge([failed(reason, null)]).fit).toBe('UNKNOWN')
    }
  )

  test('二輪不可は、報告の排気量に関係なく NOT_FIT', () => {
    expect(judge([failed('NOT_ALLOWED', 1000)])).toEqual({
      fit: 'NOT_FIT',
      reason: {
        code: 'FAILED_REPORT',
        failReason: 'NOT_ALLOWED',
        displacementClass: 'OVER_400',
      },
    })
    expect(judge([failed('NOT_ALLOWED', null)]).fit).toBe('NOT_FIT')
  })

  test.each([
    'FULL',
    'RESERVATION_REQUIRED',
    'CLOSED',
    'GATE_NOT_DETECTED',
    'OTHER',
  ] as const)('「%s」は判定に使わない', (reason) => {
    expect(judge([failed(reason, 400)]).fit).toBe('UNKNOWN')
  })

  test('置けた報告と置けなかった報告がある場合は、新しいほうを使う', () => {
    const parkedOld = buildParkingReport({
      userId: 'a',
      displacement: 400,
      visitedOn: '2026-10-01',
    })
    const failedNew = failed('NOT_ALLOWED', 400, {
      userId: 'b',
      visitedOn: '2026-11-01',
    })
    const parkedNewest = buildParkingReport({
      userId: 'c',
      displacement: 400,
      visitedOn: '2026-12-01',
    })
    expect(judge([parkedOld, failedNew]).fit).toBe('NOT_FIT')
    expect(judge([parkedOld, failedNew, parkedNewest]).fit).toBe('PARKED')
  })

  test('置けた実績は、排気量の上限より優先する', () => {
    const report = buildParkingReport({
      displacement: 400,
      conditions: { displacementLimit: 'UP_TO_250' },
    })
    expect(judge([report]).fit).toBe('PARKED')
  })
})

describe('toDisplacementClass', () => {
  test.each([
    [50, 'UP_TO_50'],
    [51, 'UP_TO_125'],
    [125, 'UP_TO_125'],
    [126, 'UP_TO_250'],
    [250, 'UP_TO_250'],
    [251, 'UP_TO_400'],
    [400, 'UP_TO_400'],
    [401, 'OVER_400'],
  ])('%dccは%s', (displacement, expected) => {
    expect(toDisplacementClass(displacement)).toBe(expected)
  })
})
