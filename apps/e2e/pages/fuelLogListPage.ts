import { type Locator, type Page } from '@playwright/test'

/**
 * 給油の台帳（全期間）の Page Object Model
 *
 * @remarks
 * /app/my-bike/{bikeId}/fuel-logs?view=all に対応。
 * 月ごとの表示は `FuelMonthPage` を使う。
 */
export class FuelLogListPage {
  readonly page: Page
  readonly ledgerSection: Locator
  readonly searchSection: Locator
  readonly searchInput: Locator
  readonly searchButton: Locator
  readonly clearButton: Locator
  readonly noResultMessage: Locator

  constructor(page: Page) {
    this.page = page
    this.ledgerSection = page.getByTestId('fuel-ledger-section')
    this.searchSection = page.getByTestId('fuel-ledger-search')
    this.searchInput = this.searchSection.getByRole('textbox', {
      name: 'メモ・ツーリング名で検索',
    })
    this.searchButton = this.searchSection.getByRole('button', {
      name: '検索',
    })
    this.clearButton = this.searchSection.getByRole('button', {
      name: 'クリア',
    })
    this.noResultMessage = this.ledgerSection.getByText(
      '該当する給油履歴が見つかりませんでした'
    )
  }

  /** 給油の台帳（全期間）へ遷移する */
  async goto(bikeId: string): Promise<void> {
    await this.page.goto(`/app/my-bike/${bikeId}/fuel-logs?view=all`)
  }

  /** キーワードを入力して検索を実行する */
  async searchByKeyword(keyword: string): Promise<void> {
    await this.searchInput.fill(keyword)
    await this.searchButton.click()
  }

  /** 検索条件をクリアする */
  async clearSearch(): Promise<void> {
    await this.clearButton.click()
  }

  /** メモ・ODO等（部分一致可）で給油の行を取得する */
  fuelLogRow(pattern: string | RegExp): Locator {
    return this.ledgerSection.getByRole('listitem').filter({ hasText: pattern })
  }
}
