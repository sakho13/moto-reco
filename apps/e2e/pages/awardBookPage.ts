import type { Locator, Page } from '@playwright/test'

/**
 * バッジコレクション（バッジの一覧）ページの Page Object Model
 *
 * @remarks
 * /app/awards に対応。
 * - `[data-testid="award-book-cover"]`: 表紙（集めたバッジの数・次の目標）
 * - 「ライダーのバッジ」: ユーザー単位のバッジ（給油回数・ツーリング回数・寄り道・ツーリング走行距離・愛車の登録）
 * - 「愛車ごとのバッジ」: 愛車1台ごとのバッジ（愛車総走行距離）
 * - ゲストには、バッジの代わりに本登録の案内だけが出る
 */
export class AwardBookPage {
  readonly page: Page
  readonly heading: Locator
  readonly cover: Locator
  readonly riderSectionHeading: Locator
  readonly bikeSectionHeading: Locator
  readonly bikeEmptyMessage: Locator
  readonly guestMessage: Locator

  constructor(page: Page) {
    this.page = page
    this.heading = page.getByRole('heading', {
      name: 'バッジコレクション',
      level: 1,
    })
    this.cover = page.getByTestId('award-book-cover')
    this.riderSectionHeading = page.getByRole('heading', {
      name: 'ライダーのバッジ',
    })
    this.bikeSectionHeading = page.getByRole('heading', {
      name: '愛車ごとのバッジ',
    })
    this.bikeEmptyMessage = page.getByText(
      '愛車を登録すると、愛車ごとのバッジを集められます。'
    )
    this.guestMessage = page.getByText('バッジは本登録すると獲得できます')
  }

  /** バッジコレクションページへ遷移する */
  async goto(): Promise<void> {
    await this.page.goto('/app/awards')
  }

  /**
   * バッジを取得する
   *
   * @param title - バッジの名前（例: 初給油）
   * @param isAchieved - 獲得済みのバッジか
   */
  badge(title: string, isAchieved: boolean): Locator {
    return this.page.getByRole('img', {
      name: new RegExp(
        `^${title}（.+・${isAchieved ? '獲得済み' : '未獲得'}）$`
      ),
    })
  }
  /**
   * 獲得済みのバッジを共有するシートを開くボタンを取得する
   *
   * @param title - バッジの名前（例: 慣らし完了）
   */
  shareButton(title: string): Locator {
    return this.page.getByRole('button', { name: `「${title}」を共有する` })
  }
}
