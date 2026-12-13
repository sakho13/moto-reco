import {
  MaintenanceScheduleCalculationService,
  type MaintenanceScheduleLogSummary,
} from '@repo/shared-domain'
import type {
  ApiResponseMaintenanceScheduleList,
  MaintenanceItem,
  MaintenanceScheduleForecast,
} from '@repo/shared-types'

const scheduleService = new MaintenanceScheduleCalculationService()

/** 一覧の1行に出す「次の点検」 */
export type MaintenanceSettingRowForecast =
  | { kind: 'noInterval' }
  | { kind: 'noRecord' }
  | {
      kind: 'mileage'
      dueMileage: number
      remainingMileage: number
      /** 前回から次回までのうち、走った割合（0〜1） */
      progress: number
    }
  | {
      kind: 'period'
      dueDate: Date
      remainingDays: number
      /** 前回から次回までのうち、過ぎた割合（0〜1） */
      progress: number
    }

/** 編集中の走行距離の間隔から求めた、ものさしの値 */
export type MileageDraftForecast = {
  lastMileage: number
  currentMileage: number
  dueMileage: number
  remainingMileage: number
}

/** 編集中の期間の間隔から求めた、次の点検の時期 */
export type PeriodDraftForecast = {
  dueDate: Date
  remainingDays: number
}

/** ものさしの目盛りと、前回・いま・次回の位置（左端からの割合） */
export type MileageRulerScale = {
  span: number
  minorUnit: number
  majorUnit: number
  nowRatio: number
  dueRatio: number
}

const clampRatio = (value: number): number => Math.min(1, Math.max(0, value))

const formatKm = (value: number): string => value.toLocaleString('ja-JP')

/**
 * 点検予定の各項目の前回の記録を、点検予定の算出に使う整備記録の形へ変換する
 *
 * @remarks
 * 前回の記録がない項目は含めない。
 */
export function toScheduleLogs(
  schedule: ApiResponseMaintenanceScheduleList
): MaintenanceScheduleLogSummary[] {
  return schedule.flatMap((forecast) =>
    forecast.lastRecord
      ? [
          {
            performedAt: new Date(forecast.lastRecord.performedAt),
            mileage: forecast.lastRecord.mileage,
            types: [forecast.type],
          },
        ]
      : []
  )
}

function forecastWith(
  item: MaintenanceItem,
  mileageInterval: number | null,
  periodMonths: number | null,
  logs: readonly MaintenanceScheduleLogSummary[],
  currentMileage: number,
  now: Date
): MaintenanceScheduleForecast {
  const [forecast] = scheduleService.calculate({
    currentMileage,
    now,
    masterItems: [
      {
        type: item.type,
        category: item.category,
        typeName: item.typeName,
        categoryName: item.categoryName,
        recommendedMileageInterval: mileageInterval,
        recommendedPeriodMonths: periodMonths,
      },
    ],
    maintenanceLogs: logs,
  })
  if (!forecast) {
    throw new Error('点検予定の算出結果がありません')
  }
  return forecast
}

/**
 * 一覧の1行に出す「次の点検」を求める
 *
 * @remarks
 * 走行距離と期間の両方に間隔があるときは、先に来る方を採る
 * （`MaintenanceScheduleCalculationService` と同じ判定）。
 */
export function buildRowForecast(
  item: MaintenanceItem,
  logs: readonly MaintenanceScheduleLogSummary[],
  currentMileage: number,
  now: Date
): MaintenanceSettingRowForecast {
  const mileageInterval = item.recommendedMileageInterval
  const periodMonths = item.recommendedPeriodMonths
  if (mileageInterval === null && periodMonths === null) {
    return { kind: 'noInterval' }
  }

  const forecast = forecastWith(
    item,
    mileageInterval,
    periodMonths,
    logs,
    currentMileage,
    now
  )
  const lastRecord = forecast.lastRecord
  if (!lastRecord) {
    return { kind: 'noRecord' }
  }

  if (
    forecast.basis === 'MILEAGE' &&
    forecast.remainingMileage !== null &&
    mileageInterval !== null
  ) {
    return {
      kind: 'mileage',
      dueMileage: lastRecord.mileage + mileageInterval,
      remainingMileage: forecast.remainingMileage,
      progress: clampRatio(
        (currentMileage - lastRecord.mileage) / mileageInterval
      ),
    }
  }

  if (
    forecast.basis === 'PERIOD' &&
    forecast.dueDate !== null &&
    forecast.remainingDays !== null
  ) {
    const startMs = lastRecord.performedAt.getTime()
    const totalMs = forecast.dueDate.getTime() - startMs
    return {
      kind: 'period',
      dueDate: forecast.dueDate,
      remainingDays: forecast.remainingDays,
      progress:
        totalMs > 0 ? clampRatio((now.getTime() - startMs) / totalMs) : 1,
    }
  }

  return { kind: 'noInterval' }
}

/** 編集中の走行距離の間隔から、次の点検の距離を求める。前回の記録がなければ null */
export function buildMileageDraft(
  item: MaintenanceItem,
  mileageInterval: number,
  logs: readonly MaintenanceScheduleLogSummary[],
  currentMileage: number,
  now: Date
): MileageDraftForecast | null {
  const forecast = forecastWith(
    item,
    mileageInterval,
    null,
    logs,
    currentMileage,
    now
  )
  if (!forecast.lastRecord || forecast.remainingMileage === null) {
    return null
  }
  return {
    lastMileage: forecast.lastRecord.mileage,
    currentMileage,
    dueMileage: forecast.lastRecord.mileage + mileageInterval,
    remainingMileage: forecast.remainingMileage,
  }
}

/** 編集中の期間の間隔から、次の点検の時期を求める。前回の記録がなければ null */
export function buildPeriodDraft(
  item: MaintenanceItem,
  periodMonths: number,
  logs: readonly MaintenanceScheduleLogSummary[],
  currentMileage: number,
  now: Date
): PeriodDraftForecast | null {
  const forecast = forecastWith(
    item,
    null,
    periodMonths,
    logs,
    currentMileage,
    now
  )
  if (forecast.dueDate === null || forecast.remainingDays === null) {
    return null
  }
  return { dueDate: forecast.dueDate, remainingDays: forecast.remainingDays }
}

const LARGEST_RULER_UNIT = 50_000

const RULER_UNITS = [
  100,
  500,
  1_000,
  2_000,
  5_000,
  10_000,
  20_000,
  LARGEST_RULER_UNIT,
]

/** 細かい目盛りの数の上限 */
const MAX_MINOR_TICKS = 24

/**
 * ものさしの長さと目盛りを決める
 *
 * @remarks
 * 長さは「既定の間隔の2倍」「編集中の間隔」「前回から走った距離」のうち
 * 最も長いものに1割の余白を足したもの。目盛りは細かい方が
 * `MAX_MINOR_TICKS` 本以下になる最小の単位で刻み、太い目盛りはその5倍。
 */
export function buildMileageRulerScale(
  draft: MileageDraftForecast,
  defaultMileageInterval: number | null
): MileageRulerScale {
  const interval = draft.dueMileage - draft.lastMileage
  const elapsed = Math.max(0, draft.currentMileage - draft.lastMileage)
  const span =
    Math.max((defaultMileageInterval ?? 0) * 2, interval, elapsed) * 1.1
  const minorUnit =
    RULER_UNITS.find((unit) => span / unit <= MAX_MINOR_TICKS) ??
    LARGEST_RULER_UNIT

  return {
    span,
    minorUnit,
    majorUnit: minorUnit * 5,
    nowRatio: clampRatio(elapsed / span),
    dueRatio: clampRatio(interval / span),
  }
}

/** 次の点検までの距離。過ぎていれば「○km 超過」 */
export function formatRemainingMileage(remainingMileage: number): string {
  return remainingMileage >= 0
    ? `あと ${formatKm(remainingMileage)}km`
    : `${formatKm(-remainingMileage)}km 超過`
}

/** 次の点検までの日数。60日以上は月に丸める */
export function formatRemainingDays(remainingDays: number): string {
  const days = Math.abs(remainingDays)
  const text = days < 60 ? `${days}日` : `${Math.round(days / 30.44)}ヶ月`
  return remainingDays >= 0 ? `あと ${text}` : `${text} 超過`
}

/** 次の点検の時期（例: 2027年3月ごろ） */
export function formatDueMonth(date: Date): string {
  return `${date.getFullYear()}年${date.getMonth() + 1}月ごろ`
}

/** 既定の点検間隔（例: 既定は 3,000km か 6ヶ月） */
export function formatDefaultInterval(
  mileageInterval: number | null,
  periodMonths: number | null
): string {
  const parts: string[] = []
  if (mileageInterval !== null) parts.push(`${formatKm(mileageInterval)}km`)
  if (periodMonths !== null) parts.push(`${periodMonths}ヶ月`)
  return parts.length > 0 ? `既定は ${parts.join(' か ')}` : '既定は目安なし'
}
