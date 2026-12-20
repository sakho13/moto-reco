import { type Locator, type Page } from '@playwright/test'

/**
 * 判子の獲得演出（モーダル）の Page Object Model
 *
 * @remarks
 * どの画面でも、未確認の判子があると表示される。
 * - 記録したときに獲得した判子: 「判子を獲得しました」で1つずつ表示
 * - 初めて判定したときにこれまでの記録で獲得した判子: 「これまでの判子を押しました」でまとめて表示
 */
export class AwardUnlockModalPage {
  readonly page: Page
  readonly modal: Locator
  readonly singleTitle: Locator
  readonly retroactiveTitle: Locator
  readonly closeButton: Locator
  readonly nextButton: Locator
  readonly bookLink: Locator

  constructor(page: Page) {
    this.page = page
    this.modal = page.getByTestId('award-unlock-modal')
    this.singleTitle = page.getByRole('heading', { name: '判子を獲得しました' })
    this.retroactiveTitle = page.getByRole('heading', {
      name: 'これまでの判子を押しました',
    })
    // ヘッダーの×ボタンも「閉じる」なので、演出の本文に絞る
    this.closeButton = this.modal.getByRole('button', {
      name: '閉じる',
      exact: true,
    })
    this.nextButton = this.modal.getByRole('button', { name: '次の判子へ' })
    this.bookLink = this.modal.getByRole('link', { name: '走行手帳を見る' })
  }

  /**
   * 演出に出ている判子の印影を取得する
   *
   * @param title - 判子の名前（例: 初給油）
   */
  stamp(title: string): Locator {
    return this.modal.getByRole('img', {
      name: new RegExp(`^${title}（.+・獲得済み）$`),
    })
  }
}
