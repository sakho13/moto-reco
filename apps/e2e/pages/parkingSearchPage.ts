import type { Locator, Page } from '@playwright/test'

/**
 * 近くの駐車場をさがすページの Page Object Model
 *
 * @remarks
 * /app/parking に対応。
 */
export class ParkingSearchPage {
  readonly page: Page
  readonly heading: Locator
  readonly map: Locator
  readonly list: Locator
  readonly status: Locator
  readonly lodgingTab: Locator
  readonly fitFilter: Locator
  readonly coveredFilter: Locator
  readonly noReservationFilter: Locator
  readonly guestHeading: Locator
  readonly listViewButton: Locator
  readonly mapViewButton: Locator
  readonly searchAreaButton: Locator
  readonly widenButton: Locator
  readonly registerButton: Locator
  readonly emptyRegisterButton: Locator
  readonly locationUnavailableMessage: Locator

  constructor(page: Page) {
    this.page = page
    this.heading = page.getByRole('heading', { name: '近くの駐車場' })
    this.map = page.locator('[data-testid="parking-map"]')
    this.list = page.locator('[data-testid="parking-list"]')
    this.status = page.getByRole('status').filter({ hasText: /検索|件|現在地/ })
    this.lodgingTab = page.getByRole('button', { name: '宿泊施設' })
    this.fitFilter = page.getByRole('button', { name: '自分のバイクで置ける' })
    this.coveredFilter = page.getByRole('button', { name: '屋根あり' })
    this.noReservationFilter = page.getByRole('button', {
      name: '予約制を除く',
    })
    this.guestHeading = page.getByRole('heading', {
      name: 'アカウントの登録が必要です',
    })
    this.listViewButton = page.getByRole('button', { name: '一覧で見る' })
    this.mapViewButton = page.getByRole('button', { name: '地図で見る' })
    this.searchAreaButton = page.getByRole('button', { name: /^このあたりで/ })
    this.widenButton = page.getByRole('button', { name: /^範囲を/ })
    this.registerButton = page.getByRole('button', {
      name: '載っていない場所を登録する',
    })
    this.emptyRegisterButton = page.getByRole('button', {
      name: 'この場所を登録する',
    })
    this.locationUnavailableMessage = page.getByText(
      '現在地を取得できませんでした'
    )
  }

  async goto(): Promise<void> {
    await this.page.goto('/app/parking')
  }

  async showList(): Promise<void> {
    await this.listViewButton.click()
  }

  /** 一覧の1件（場所の名前で特定する） */
  listItem(name: string): Locator {
    return this.list.getByRole('link').filter({ hasText: name })
  }

  /** 地図のピン（「名前、判定」で読み上げられる） */
  pin(label: string): Locator {
    return this.map.getByRole('button', { name: label })
  }

  /** 地図をドラッグして動かす */
  async dragMap(deltaX: number, deltaY: number): Promise<void> {
    const box = await this.map.boundingBox()
    if (!box) throw new Error('地図が表示されていません')
    const x = box.x + box.width / 2
    const y = box.y + box.height / 2
    await this.page.mouse.move(x, y)
    await this.page.mouse.down()
    await this.page.mouse.move(x + deltaX, y + deltaY, { steps: 10 })
    await this.page.mouse.up()
  }
}
