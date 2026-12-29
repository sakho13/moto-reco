import type { Locator, Page } from '@playwright/test'

/**
 * 駐車場・宿泊施設の詳細ページの Page Object Model
 *
 * @remarks
 * /app/parking/[id] に対応。
 */
export class ParkingDetailPage {
  readonly page: Page
  readonly fit: Locator
  readonly reports: Locator
  readonly routeLink: Locator
  readonly reportButton: Locator
  readonly flagButton: Locator
  readonly flaggedButton: Locator
  readonly backButton: Locator
  readonly deleteReportButton: Locator
  readonly flagSheet: Locator
  readonly reservationNotice: Locator

  constructor(page: Page) {
    this.page = page
    this.fit = page.locator('[data-testid="parking-fit"]')
    this.reports = page.locator('[data-testid="parking-reports"]')
    this.routeLink = page.getByRole('link', { name: /Google マップ/ })
    this.reportButton = page.getByRole('button', { name: '報告する' })
    this.flagButton = page.getByRole('button', { name: '問題を報告' })
    this.flaggedButton = page.getByRole('button', {
      name: '問題を報告済みです',
    })
    this.backButton = page.getByRole('button', { name: '← 検索に戻る' })
    this.deleteReportButton = page.getByRole('button', {
      name: 'この報告を削除',
    })
    this.flagSheet = page.getByRole('dialog', { name: '問題を報告' })
    this.reservationNotice = page.locator('[data-testid="parking-reservation"]')
  }

  async goto(placeId: string): Promise<void> {
    await this.page.goto(`/app/parking/${placeId}`)
  }

  placeName(name: string): Locator {
    return this.page.getByRole('heading', { name, level: 1 })
  }

  /** 条件の1行（「屋根」「料金」など） */
  condition(label: string): Locator {
    return this.page
      .locator('dl > div')
      .filter({ has: this.page.getByText(label, { exact: true }) })
  }

  /** 問題を報告する */
  async flag(reason: string): Promise<void> {
    await this.flagButton.click()
    await this.flagSheet.getByLabel(reason).check()
    await this.flagSheet.getByRole('button', { name: '送信する' }).click()
  }
}
