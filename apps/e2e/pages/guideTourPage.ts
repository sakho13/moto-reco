import { type Locator, type Page } from '@playwright/test'

/**
 * 使い方の案内（吹き出しツアー）の Page Object Model
 *
 * @remarks
 * ログイン後のどのページにも重なって出る。吹き出しは driver.js の
 * `role="dialog"` で、題名がアクセシブルネームになる。
 * 未使用の機能の印は `data-unused-feature-badge` 属性で見分ける。
 */
export class GuideTourPage {
  readonly page: Page
  readonly dialog: Locator
  readonly nextButton: Locator
  readonly doneButton: Locator
  readonly skipButton: Locator
  readonly progressText: Locator

  constructor(page: Page) {
    this.page = page
    this.dialog = page.getByRole('dialog')
    this.nextButton = this.dialog.getByRole('button', { name: '次へ' })
    this.doneButton = this.dialog.getByRole('button', { name: '完了' })
    this.skipButton = this.dialog.getByRole('button', { name: 'スキップ' })
    this.progressText = this.dialog.locator('.driver-popover-progress-text')
  }

  /** 題名で吹き出しを取得する */
  dialogTitled(title: string): Locator {
    return this.page.getByRole('dialog', { name: title })
  }

  /** 案内が指している `data-guide-tour` 属性の要素を取得する */
  highlightedTarget(target: string): Locator {
    return this.page.locator(
      `[data-guide-tour="${target}"].driver-active-element`
    )
  }

  /** `data-guide-tour` 属性の要素に付いた未使用の印を取得する */
  unusedBadgeOf(target: string): Locator {
    return this.page.locator(
      `[data-guide-tour="${target}"] [data-unused-feature-badge]`
    )
  }

  /** 「スキップ」を押し、閉じた日時の保存を待つ */
  async skip(): Promise<void> {
    const dismissed = this.page.waitForResponse(
      (res) =>
        res.url().includes('/api/v1/user/guide-tour/dismiss') &&
        res.request().method() === 'POST'
    )
    await this.skipButton.click()
    await dismissed
  }
}
