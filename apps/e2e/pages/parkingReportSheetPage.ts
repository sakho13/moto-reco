import type { Locator, Page } from '@playwright/test'

/**
 * 「置けた / 置けなかった」を報告するシートの Page Object Model
 */
export class ParkingReportSheetPage {
  readonly page: Page
  readonly sheet: Locator
  readonly parkedButton: Locator
  readonly notParkedButton: Locator
  readonly detailToggle: Locator
  readonly commentInput: Locator
  readonly visitedOnInput: Locator
  readonly submitButton: Locator

  constructor(page: Page) {
    this.page = page
    this.sheet = page.getByRole('dialog', { name: 'この場所の報告' })
    this.parkedButton = this.sheet.getByRole('button', {
      name: '置けた',
      exact: true,
    })
    this.notParkedButton = this.sheet.getByRole('button', {
      name: '置けなかった',
    })
    this.detailToggle = this.sheet.getByRole('button', { name: /くわしく/ })
    this.commentInput = this.sheet.getByLabel('コメント')
    this.visitedOnInput = this.sheet.getByLabel('訪問日')
    this.submitButton = this.sheet.getByRole('button', { name: '送信する' })
  }

  /** 選択肢のチップを選ぶ（例: `selectChip('屋根', '屋根あり')`） */
  async selectChip(group: string, option: string): Promise<void> {
    await this.sheet
      .getByRole('group', { name: group })
      .getByRole('button', { name: option, exact: true })
      .click()
  }
}
