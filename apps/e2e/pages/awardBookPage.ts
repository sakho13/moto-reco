import { type Locator, type Page } from '@playwright/test'

/**
 * 走行手帳（判子のスタンプ帳）ページの Page Object Model
 *
 * @remarks
 * /app/awards に対応。
 * - `[data-testid="award-book-cover"]`: 表紙（集めた判子の数・次の目標）
 * - 「ライダーの判子」: ユーザー単位の判子（給油回数・ツーリング回数・ツーリング走行距離）
 * - 「愛車ごとの判子」: 愛車1台ごとの判子（愛車総走行距離）
 */
export class AwardBookPage {
  readonly page: Page
  readonly heading: Locator
  readonly cover: Locator
  readonly riderSectionHeading: Locator
  readonly bikeSectionHeading: Locator
  readonly bikeEmptyMessage: Locator

  constructor(page: Page) {
    this.page = page
    this.heading = page.getByRole('heading', { name: '走行手帳', level: 1 })
    this.cover = page.getByTestId('award-book-cover')
    this.riderSectionHeading = page.getByRole('heading', {
      name: 'ライダーの判子',
    })
    this.bikeSectionHeading = page.getByRole('heading', {
      name: '愛車ごとの判子',
    })
    this.bikeEmptyMessage = page.getByText(
      '愛車を登録すると、愛車ごとの判子を集められます。'
    )
  }

  /** 走行手帳ページへ遷移する */
  async goto(): Promise<void> {
    await this.page.goto('/app/awards')
  }

  /**
   * 判子の印影を取得する
   *
   * @param title - 判子の名前（例: 初給油）
   * @param isAchieved - 獲得済みの判子か
   */
  stamp(title: string, isAchieved: boolean): Locator {
    return this.page.getByRole('img', {
      name: new RegExp(
        `^${title}（.+・${isAchieved ? '獲得済み' : '未獲得'}）$`
      ),
    })
  }
}
