import type {
  ApiResponseInsuranceItem,
  InsuranceStatus,
  InsuranceType,
} from '@repo/shared-types'

/**
 * 暦日（`YYYY-MM-DD`）を `YYYY/MM/DD` で表示する
 *
 * @remarks
 * `Date` を介すとタイムゾーンで日付がずれるため、文字列のまま置き換える。
 */
export function formatDateOnly(dateOnly: string): string {
  return dateOnly.replaceAll('-', '/')
}

/**
 * 保険期間を「YYYY/MM/DD 〜 YYYY/MM/DD」で表示する
 */
export function formatInsurancePeriod(
  item: Pick<ApiResponseInsuranceItem, 'startDate' | 'endDate'>
): string {
  return `${formatDateOnly(item.startDate)} 〜 ${formatDateOnly(item.endDate)}`
}

/**
 * 期限の状態のラベル（満了が近い・過ぎたときは日数を添える）
 */
export function formatInsuranceStatus(
  item: Pick<ApiResponseInsuranceItem, 'status' | 'daysUntilExpiry'>
): string {
  switch (item.status) {
    case 'NOT_STARTED':
      return '開始前'
    case 'ACTIVE':
      return '有効'
    case 'EXPIRING_SOON':
      return item.daysUntilExpiry === 0
        ? '今日で満了'
        : `満了まであと${item.daysUntilExpiry}日`
    case 'EXPIRED':
      return `満了から${Math.abs(item.daysUntilExpiry)}日`
    case 'RENEWED':
      return '更新済み'
  }
}

/**
 * 状態の強調の度合い（色分けに使う）
 */
export function getInsuranceStatusTone(
  status: InsuranceStatus
): 'normal' | 'warning' | 'danger' | 'muted' {
  if (status === 'EXPIRING_SOON') return 'warning'
  if (status === 'EXPIRED') return 'danger'
  if (status === 'RENEWED') return 'muted'
  return 'normal'
}

/**
 * 「更新を登録」を出すか（満了が近い・過ぎた契約で、まだ更新していないもの）
 */
export function canRenewInsurance(status: InsuranceStatus): boolean {
  return status === 'EXPIRING_SOON' || status === 'EXPIRED'
}

/**
 * 暦日に月数を足す（月末は足した先の月末にそろえる。例: 1/31 + 1か月 = 2/28）
 */
export function addMonthsToDateOnly(dateOnly: string, months: number): string {
  const [year, month, day] = dateOnly.split('-').map(Number) as [
    number,
    number,
    number,
  ]
  const totalMonths = year * 12 + (month - 1) + months
  const nextYear = Math.floor(totalMonths / 12)
  const nextMonth = (totalMonths % 12) + 1
  const lastDay = new Date(Date.UTC(nextYear, nextMonth, 0)).getUTCDate()
  const nextDay = Math.min(day, lastDay)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${nextYear}-${pad(nextMonth)}-${pad(nextDay)}`
}

/**
 * 2つの暦日のあいだの月数（日は見ない）
 */
const countMonths = (from: string, to: string): number => {
  const [fromYear, fromMonth] = from.split('-').map(Number) as [number, number]
  const [toYear, toMonth] = to.split('-').map(Number) as [number, number]
  return (toYear - fromYear) * 12 + (toMonth - fromMonth)
}

/**
 * 契約を更新するときの入力の初期値
 *
 * @remarks
 * 新しい契約は前の契約の満了日に始まり、前の契約と同じ月数で満了する
 * （自賠責保険は満了日の正午に切り替わるため、開始日は満了日と同じ日にする）。
 * 保険会社・補償内容は引き継ぎ、証明書番号・保険料・メモは空にする。
 */
export function buildRenewalDraft(
  item: Pick<
    ApiResponseInsuranceItem,
    'type' | 'startDate' | 'endDate' | 'insurerName' | 'coverageNote'
  >
): {
  type: InsuranceType
  startDate: string
  endDate: string
  insurerName: string | null
  coverageNote: string | null
} {
  const months = Math.max(countMonths(item.startDate, item.endDate), 1)
  return {
    type: item.type,
    startDate: item.endDate,
    endDate: addMonthsToDateOnly(item.endDate, months),
    insurerName: item.insurerName,
    coverageNote: item.coverageNote,
  }
}
