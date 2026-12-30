import type { Locator, Page } from '@playwright/test'

/**
 * 原付免許試験の練習ページの Page Object Model
 *
 * @remarks
 * /moped-test に対応。
 */
export class MopedTestPage {
  readonly page: Page
  readonly heading: Locator
  readonly quiz: Locator
  readonly correctButton: Locator
  readonly progressBar: Locator
  readonly retryButton: Locator
  readonly catalog: Locator

  constructor(page: Page) {
    this.page = page
    this.heading = page.getByRole('heading', { level: 1 })
    this.quiz = page.getByRole('region', { name: '練習問題', exact: true })
    this.correctButton = this.quiz.getByRole('button', {
      name: '正しい',
      exact: true,
    })
    this.progressBar = this.quiz.getByRole('progressbar')
    this.retryButton = this.quiz.getByRole('button', { name: 'もう一度挑戦' })
    this.catalog = page.getByRole('region', { name: '問題と解説の一覧' })
  }

  async goto(): Promise<void> {
    await this.page.goto('/moped-test')
  }
}
