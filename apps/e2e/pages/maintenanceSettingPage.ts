import { type Locator, type Page } from '@playwright/test'

/**
 * 点検間隔の設定ページの Page Object Model
 *
 * @remarks
 * /app/my-bike/{bikeId}/maintenance-settings に対応。
 * 項目の行は編集できるユーザーではボタンとして表示される。
 */
export class MaintenanceSettingPage {
  readonly page: Page
  readonly backButton: Locator
  readonly heading: Locator
  readonly list: Locator
  readonly notificationSettingsLink: Locator
  readonly mileageInput: Locator
  readonly periodInput: Locator
  readonly mileageStepUpButton: Locator
  readonly notifyCheckbox: Locator
  readonly saveButton: Locator
  readonly resetButton: Locator

  constructor(page: Page) {
    this.page = page
    this.backButton = page.getByRole('button', { name: '戻る' })
    this.heading = page.getByRole('heading', { name: '点検間隔の設定' })
    this.list = page.getByTestId('maintenance-setting-list')
    this.notificationSettingsLink = page.getByRole('link', {
      name: '通知設定',
    })
    this.mileageInput = page.getByLabel('走行距離の間隔（km）')
    this.periodInput = page.getByLabel('期間の間隔（ヶ月）')
    this.mileageStepUpButton = page.getByRole('button', {
      name: '500km増やす',
    })
    this.notifyCheckbox = page.getByLabel('この項目を通知する')
    this.saveButton = page.getByRole('button', { name: '保存' })
    this.resetButton = page.getByRole('button', { name: '既定に戻す' })
  }

  /** 点検間隔の設定ページへ遷移する */
  async goto(bikeId: string): Promise<void> {
    await this.page.goto(`/app/my-bike/${bikeId}/maintenance-settings`)
  }

  /** 項目名で一覧の行（ボタン）を取得する */
  itemRow(typeName: string): Locator {
    return this.list.getByRole('button', {
      name: new RegExp(`^${typeName}`),
    })
  }

  /** 項目名から開いた編集シートを取得する */
  editDialog(typeName: string): Locator {
    return this.page.getByRole('dialog', { name: `${typeName}の点検間隔` })
  }

  /** 項目の行をタップして編集シートを開く */
  async openItem(typeName: string): Promise<void> {
    await this.itemRow(typeName).click()
    await this.editDialog(typeName).waitFor()
  }

  /** 編集シートに点検間隔を入力して保存し、シートが閉じるのを待つ */
  async saveInterval(
    typeName: string,
    mileage: string,
    period: string
  ): Promise<void> {
    await this.mileageInput.fill(mileage)
    await this.periodInput.fill(period)
    await this.saveButton.click()
    await this.editDialog(typeName).waitFor({ state: 'hidden' })
  }
}
