import type { Locator, Page } from '@playwright/test'

/**
 * バッジを共有するシートの Page Object Model
 *
 * @remarks
 * 獲得の演出の「このバッジを共有する」、またはバッジコレクションの獲得済みのバッジから開く。
 * プレビューにはサーバーで描いた共有画像そのものが出る。
 */
export class AwardShareSheetPage {
  readonly page: Page
  readonly sheet: Locator
  readonly title: Locator
  readonly preview: Locator
  readonly wideOption: Locator
  readonly tallOption: Locator
  readonly riderSwitch: Locator
  readonly bikeSwitch: Locator
  readonly saveButton: Locator
  readonly closeButton: Locator

  constructor(page: Page) {
    this.page = page
    this.sheet = page.getByTestId('award-share-sheet')
    this.title = page.getByRole('heading', { name: 'バッジを共有' })
    this.preview = this.sheet.getByRole('img', {
      name: /^共有する画像のプレビュー/,
    })
    this.wideOption = this.sheet.getByRole('radio', { name: '横長（X など）' })
    this.tallOption = this.sheet.getByRole('radio', {
      name: '縦長（ストーリー）',
    })
    this.riderSwitch = this.sheet.getByRole('switch', {
      name: /ライダーの名前を入れる/,
    })
    this.bikeSwitch = this.sheet.getByRole('switch', {
      name: /愛車の名前を入れる/,
    })
    this.saveButton = this.sheet.getByRole('button', { name: '保存' })
    // シートのヘッダーの×ボタン
    this.closeButton = page
      .getByRole('dialog', { name: 'バッジを共有' })
      .getByRole('button', { name: '閉じる' })
  }

  /**
   * プレビューの画像の大きさ（読み込みが済んでから）を取得する
   */
  async previewSize(): Promise<{ width: number; height: number }> {
    await this.preview.evaluate((img: HTMLImageElement) => img.decode())
    return this.preview.evaluate((img: HTMLImageElement) => ({
      width: img.naturalWidth,
      height: img.naturalHeight,
    }))
  }
}
