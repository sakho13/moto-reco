import type { MaintenanceReminderItem } from '@repo/shared-types'
import { toJstCalendarDate } from './maintenanceScheduleMath'

/** 本文で項目名と detail の間に入れる全角スペース */
const TYPE_NAME_SEPARATOR = '　'

/** 改行しない空白。数値と前後の語のあいだで行が分かれないようにする */
const NBSP = '\u00A0'

/** detail で走行距離と期間の文をつなぐ区切り（「/」は前の文の行末に残す） */
const DETAIL_SEPARATOR = `${NBSP}/ `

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
   * アプリ内通知の本文
   *
   * @remarks
   * 1項目1行で、時期を過ぎた項目を先に並べる（同じ段階の中は渡された順）。
   * 走行距離の目安を使う項目があるときだけ、空行のあとに判定に使った総走行距離を添える。
   */
  public body(
    items: readonly MaintenanceReminderItem[],
    currentMileage: number
  ): string {
    const lines = [
      ...items.filter((item) => item.stage === 'OVERDUE'),
      ...items.filter((item) => item.stage !== 'OVERDUE'),
    ].map(
      (item) => `${item.typeName}${TYPE_NAME_SEPARATOR}${this.detail(item)}`
    )
    if (!this.includesMileage(items)) {
      return lines.join('\n')
    }
    return [
      ...lines,
      '',
      `走行距離は最後に記録した ${this.formatNumber(currentMileage)}km をもとにしています`,
    ].join('\n')
  }

  /**
   * 走行距離の目安を使う項目があるか（本文に走行距離の文を添えるか）
   */
  public includesMileage(items: readonly MaintenanceReminderItem[]): boolean {
    return items.some(
      (item) => item.dueMileage !== null && item.remainingMileage !== null
    )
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
      return `あと${NBSP}${this.formatNumber(remainingMileage)}km（${due}）`
    }
    if (remainingMileage === 0) {
      return `${due}${NBSP}に達しました`
    }
    return `${this.formatNumber(-remainingMileage)}km${NBSP}超過（${due}）`
  }

  private periodDetail(dueDate: Date, remainingDays: number): string {
    const date = this.formatDate(dueDate)
    if (remainingDays > 0) {
      return `${date}まで（あと${NBSP}${this.formatNumber(remainingDays)}日）`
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
