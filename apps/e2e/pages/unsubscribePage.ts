import { type Locator, type Page } from '@playwright/test'

/**
 * お知らせメールを止めるページの Page Object Model
 *
 * @remarks
 * /app/unsubscribe に対応。ログインせずに開ける。
 */
export class UnsubscribePage {
  readonly page: Page
  readonly heading: Locator
  readonly stopButton: Locator
  readonly stoppedMessage: Locator
  readonly errorMessage: Locator
  readonly notificationSettingsLink: Locator
  readonly quitLink: Locator

  constructor(page: Page) {
    this.page = page
    this.heading = page.getByRole('heading', { name: 'お知らせメールの停止' })
    this.stopButton = page.getByRole('button', { name: 'メールを止める' })
    this.stoppedMessage = page.getByRole('status').filter({
      hasText: 'メンテナンスのお知らせメールを止めました',
    })
    this.errorMessage = page.locator(
      '[role="alert"]:not(#__next-route-announcer__)'
    )
    this.notificationSettingsLink = page.getByRole('link', {
      name: '通知設定',
    })
    this.quitLink = page.getByRole('link', { name: '退会の手続きへ' })
  }

  /**
   * メールのリンクと同じURLを開く
   *
   * @param token - メールを止めるためのトークン
   */
  async goto(token: string): Promise<void> {
    await this.page.goto(`/app/unsubscribe?token=${encodeURIComponent(token)}`)
  }
}
