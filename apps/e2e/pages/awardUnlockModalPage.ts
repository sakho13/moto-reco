import type { Locator, Page } from '@playwright/test'

/**
 * バッジの獲得演出（モーダル）の Page Object Model
 *
 * @remarks
 * どの画面でも、未確認のバッジがあると表示される。
 * - 記録したときに獲得したバッジ: 「バッジを獲得しました」で1つずつ表示
 * - 初めて判定したときにこれまでの記録で獲得したバッジ: 「これまでのバッジを獲得しました」でまとめて表示
 */
export class AwardUnlockModalPage {
  readonly page: Page
  readonly modal: Locator
  readonly singleTitle: Locator
  readonly retroactiveTitle: Locator
  readonly closeButton: Locator
  readonly nextButton: Locator
  /** 残りの演出をまとめてスキップするボタン（続けて獲得したときだけ出る） */
  readonly skipButton: Locator
  readonly bookLink: Locator
  /** 記録したときに獲得したバッジを共有するシートを開くボタン */
  readonly shareButton: Locator
  /** 獲得したバッジの次の段階（あといくつで獲得できるか） */
  readonly nextTier: Locator
  /** 最上段を獲得したときの「すべて獲得しました」 */
  readonly completeMessage: Locator

  constructor(page: Page) {
    this.page = page
    this.modal = page.getByTestId('award-unlock-modal')
    this.singleTitle = page.getByRole('heading', {
      name: 'バッジを獲得しました',
    })
    this.retroactiveTitle = page.getByRole('heading', {
      name: 'これまでのバッジを獲得しました',
    })
    // ヘッダーの×ボタンも「閉じる」なので、演出の本文に絞る
    this.closeButton = this.modal.getByRole('button', {
      name: '閉じる',
      exact: true,
    })
    this.nextButton = this.modal.getByRole('button', { name: '次のバッジへ' })
    this.skipButton = this.modal.getByRole('button', {
      name: /^残り\d+個をスキップ$/,
    })
    this.bookLink = this.modal.getByRole('link', {
      name: 'バッジコレクションを見る',
    })
    this.shareButton = this.modal.getByRole('button', {
      name: 'このバッジを共有する',
    })
    this.nextTier = page.getByTestId('award-unlock-next')
    this.completeMessage = page.getByTestId('award-unlock-complete')
  }

  /**
   * 演出に出ているバッジを取得する
   *
   * @param title - バッジの名前（例: 初給油）
   */
  badge(title: string): Locator {
    return this.modal.getByRole('img', {
      name: new RegExp(`^${title}（.+・獲得済み）$`),
    })
  }
}
