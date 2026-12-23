import type { InsuranceReminderItem } from './InsuranceReminderEvaluationService'

/** 本文で保険の種類と detail の間に入れる全角スペース */
const TYPE_NAME_SEPARATOR = '　'

/** 改行しない空白。数値と前後の語のあいだで行が分かれないようにする */
const NBSP = '\u00A0'

/**
 * 保険の満了通知の文面を組み立てるドメインサービス
 *
 * @remarks
 * アプリ内通知とメールで同じ書式を使う。日付は満了日（JST の暦日）をそのまま表す。
 */
export class InsuranceReminderMessageFormatter {
  /**
   * アプリ内通知のタイトル
   */
  public title(
    bikeName: string,
    items: readonly InsuranceReminderItem[]
  ): string {
    return items.some((item) => item.stage === 'EXPIRED')
      ? `${bikeName}に満了した保険があります`
      : `${bikeName}の保険の満了日が近づいています`
  }

  /**
   * アプリ内通知の本文
   *
   * @remarks
   * 1件1行で、満了したものを先に並べる（同じ段階の中は渡された順）。
   * 空行のあとに、更新したら新しい契約を登録するよう添える。
   */
  public body(items: readonly InsuranceReminderItem[]): string {
    const lines = [
      ...items.filter((item) => item.stage === 'EXPIRED'),
      ...items.filter((item) => item.stage !== 'EXPIRED'),
    ].map(
      (item) => `${item.typeName}${TYPE_NAME_SEPARATOR}${this.detail(item)}`
    )
    return [
      ...lines,
      '',
      '更新の手続きを済ませたら、新しい契約を登録してください',
    ].join('\n')
  }

  /**
   * 保険1件の満了日と残りを表す文（保険の種類を含まない）
   */
  public detail(item: InsuranceReminderItem): string {
    const date = this.formatDate(item.endDate)
    if (item.remainingDays > 0) {
      return `${date}${NBSP}満了（あと${NBSP}${item.remainingDays.toLocaleString('ja-JP')}日）`
    }
    if (item.remainingDays === 0) {
      return `${date}${NBSP}満了（今日まで）`
    }
    return `${date}${NBSP}満了（${(-item.remainingDays).toLocaleString('ja-JP')}日経過）`
  }

  private formatDate(dateOnly: string): string {
    const [year, month, day] = dateOnly.split('-').map(Number)
    return `${year}年${month}月${day}日`
  }
}
