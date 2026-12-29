import type { Locator, Page } from '@playwright/test'

/**
 * 駐車場・宿泊施設の登録ページの Page Object Model
 *
 * @remarks
 * /app/parking/new に対応。
 */
export class ParkingRegisterPage {
  readonly page: Page
  readonly heading: Locator
  readonly lodgingTab: Locator
  readonly nameInput: Locator
  readonly feeInput: Locator
  readonly map: Locator
  readonly reportCheckbox: Locator
  readonly submitButton: Locator
  readonly duplicateSheet: Locator
  readonly forceCreateButton: Locator

  constructor(page: Page) {
    this.page = page
    this.heading = page.getByRole('heading', { name: '場所を登録' })
    this.lodgingTab = page.getByRole('button', { name: '宿泊施設' })
    this.nameInput = page.locator('#parkingName')
    this.feeInput = page.locator('#parkingFeeNote')
    this.map = page.locator('[data-testid="parking-location"]')
    this.reportCheckbox = page.getByRole('checkbox', {
      name: '最初の報告も一緒に送る',
    })
    this.submitButton = page.getByRole('button', { name: '登録する' })
    this.duplicateSheet = page.getByRole('dialog', {
      name: '登録済みの場所があります',
    })
    this.forceCreateButton = this.duplicateSheet.getByRole('button', {
      name: '別の場所として登録する',
    })
  }

  async goto(): Promise<void> {
    await this.page.goto('/app/parking/new')
  }

  /** 登録後の詳細ページに移るまで待つ */
  async waitForDetail(): Promise<void> {
    await this.page.waitForURL(/\/app\/parking\/(?!new)[^/]+$/, {
      timeout: 15_000,
    })
  }
}
