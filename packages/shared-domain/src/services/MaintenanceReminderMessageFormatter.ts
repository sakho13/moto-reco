import type { MaintenanceReminderItem } from '@repo/shared-types'
import { toJstCalendarDate } from './maintenanceScheduleMath'

/** 本文で項目名と detail の間に入れる全角スペース */
const TYPE_NAME_SEPARATOR = '　'

/** detail で走行距離と期間の文をつなぐ区切り */
const DETAIL_SEPARATOR = ' / '

/**
 * メンテナンス通知の文面を組み立てるドメインサービス
 *
 * @remarks
 * アプリ内通知とメールで同じ書式を使う。日付は JST、数値は桁区切りで表す。
 */
export class MaintenanceReminderMessageFormatter {
  /**
   * アプリ内通知のタイトル
   */
  public title(
    bikeName: string,
    items: readonly MaintenanceReminderItem[]
  ): string {
    return items.some((item) => item.stage === 'OVERDUE')
      ? `${bikeName}に点検時期を過ぎた項目があります`
      : `${bikeName}の点検時期が近づいています`
  }

  /**
   * アプリ内通知の本文（1項目1行と、判定に使った総走行距離）
   */
  public body(
    items: readonly MaintenanceReminderItem[],
    currentMileage: number
  ): string {
    const lines = items.map(
      (item) => `${item.typeName}${TYPE_NAME_SEPARATOR}${this.detail(item)}`
    )
    return [
      ...lines,
      '',
      `走行距離は最後に記録した ${this.formatNumber(currentMileage)}km をもとにしています`,
    ].join('\n')
  }

  /**
   * 項目1件の残り・期日を表す文（項目名を含まない）
   */
  public detail(item: MaintenanceReminderItem): string {
    const parts: string[] = []
    if (item.dueMileage !== null && item.remainingMileage !== null) {
      parts.push(this.mileageDetail(item.dueMileage, item.remainingMileage))
    }
    if (item.dueDate !== null && item.remainingDays !== null) {
      parts.push(this.periodDetail(item.dueDate, item.remainingDays))
    }
    return parts.join(DETAIL_SEPARATOR)
  }

  private mileageDetail(dueMileage: number, remainingMileage: number): string {
    const due = `${this.formatNumber(dueMileage)}km`
    if (remainingMileage > 0) {
      return `あと ${this.formatNumber(remainingMileage)}km（${due}）`
    }
    if (remainingMileage === 0) {
      return `${due} に達しました`
    }
    return `${this.formatNumber(-remainingMileage)}km 超過（${due}）`
  }

  private periodDetail(dueDate: Date, remainingDays: number): string {
    const date = this.formatDate(dueDate)
    if (remainingDays > 0) {
      return `${date}まで（あと ${this.formatNumber(remainingDays)}日）`
    }
    if (remainingDays === 0) {
      return `${date}（今日）`
    }
    return `${date}（${this.formatNumber(-remainingDays)}日超過）`
  }

  private formatDate(date: Date): string {
    const { year, month, day } = toJstCalendarDate(date)
    return `${year}年${month}月${day}日`
  }

  private formatNumber(value: number): string {
    return value.toLocaleString('ja-JP')
  }
}
