import { expect, type Locator, type Page } from '@playwright/test'

/**
 * 燃費ページ（月ごとの表示）の Page Object Model
 *
 * @remarks
 * /app/my-bike/{bikeId}/fuel-logs に対応。
 */
export class FuelMonthPage {
  readonly page: Page
  readonly pager: Locator
  readonly previousMonthButton: Locator
  readonly nextMonthButton: Locator
  readonly yearSelect: Locator
  readonly monthSelect: Locator
  readonly summary: Locator
  readonly chart: Locator
  readonly ledger: Locator
  readonly allLink: Locator
  readonly emptyMessage: Locator

  constructor(page: Page) {
    this.page = page
    this.pager = page.getByRole('group', { name: '表示する月' })
    this.previousMonthButton = this.pager.getByRole('button', {
      name: '前の月',
    })
    this.nextMonthButton = this.pager.getByRole('button', { name: '次の月' })
    this.yearSelect = this.pager.getByRole('combobox', { name: '年' })
    this.monthSelect = this.pager.getByRole('combobox', { name: '月' })
    this.summary = page.getByTestId('fuel-month-summary')
    this.chart = page.getByTestId('fuel-month-chart')
    this.ledger = page.getByTestId('fuel-month-ledger')
    this.allLink = this.ledger.getByRole('link', { name: 'すべて見る' })
    this.emptyMessage = page.getByText('給油履歴がまだありません')
  }

  /** 燃費ページへ遷移する */
  async goto(bikeId: string): Promise<void> {
    await this.page.goto(`/app/my-bike/${bikeId}/fuel-logs`)
  }

  /** 表示中の年月を確認する */
  async expectMonth(year: number, month: number): Promise<void> {
    await expect(this.yearSelect).toHaveValue(String(year))
    await expect(this.monthSelect).toHaveValue(String(month))
  }

  /** 集計の数値（「8月の最高」「全体平均」など）の項目を取得する */
  figure(label: string): Locator {
    return this.summary
      .locator('dl > div')
      .filter({ has: this.page.getByText(label, { exact: true }) })
  }

  /** グラフの月の列（ボタン）を取得する */
  chartMonth(month: number): Locator {
    return this.chart.getByRole('button', { name: new RegExp(`^${month}月 `) })
  }

  /** 選んだ月の給油の行を取得する */
  fuelLogRow(pattern: string | RegExp): Locator {
    return this.ledger.getByRole('listitem').filter({ hasText: pattern })
  }
}
