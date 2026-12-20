import { type Locator, type Page } from '@playwright/test'

/**
 * 通知設定ページの Page Object Model
 *
 * @remarks
 * /app/profile/notifications に対応。
 * - メンテナンスの通知カード (BaseCard title="メンテナンスの通知")
 * - 知らせ方のスイッチ（アプリ内・メール）
 * - 何km前・何日前の入力ダイヤル（− / ＋ と候補、入力に連動する例）
 */
export class NotificationSettingsPage {
  readonly page: Page
  readonly backButton: Locator
  readonly heading: Locator
  readonly maintenanceCardHeading: Locator
  readonly inAppSwitch: Locator
  readonly emailSwitch: Locator
  readonly emailMissingNote: Locator
  readonly emailMissingProfileLink: Locator
  readonly mileageBeforeInput: Locator
  readonly mileageBeforeStepDownButton: Locator
  readonly mileageBeforeStepUpButton: Locator
  readonly mileageBeforePresets: Locator
  readonly mileageBeforeExample: Locator
  readonly daysBeforeInput: Locator
  readonly daysBeforeStepDownButton: Locator
  readonly daysBeforeStepUpButton: Locator
  readonly daysBeforePresets: Locator
  readonly daysBeforeExample: Locator
  readonly saveButton: Locator
  readonly savedToast: Locator

  constructor(page: Page) {
    this.page = page
    this.backButton = page.getByRole('button', { name: '戻る' })
    this.heading = page.getByRole('heading', { name: '通知設定', exact: true })
    this.maintenanceCardHeading = page.getByRole('heading', {
      name: 'メンテナンスの通知',
    })
    this.inAppSwitch = page.getByRole('switch', { name: 'アプリ内で知らせる' })
    this.emailSwitch = page.getByRole('switch', { name: 'メールで知らせる' })
    this.emailMissingNote = page.getByText(
      '通知用メールアドレスが設定されていないため、メールは届きません'
    )
    this.emailMissingProfileLink = page.getByRole('link', {
      name: 'プロフィールで設定する',
    })
    this.mileageBeforeInput = page.getByLabel('点検時期の何km前に知らせるか')
    this.mileageBeforeStepDownButton = page.getByRole('button', {
      name: '100km減らす',
    })
    this.mileageBeforeStepUpButton = page.getByRole('button', {
      name: '100km増やす',
    })
    this.mileageBeforePresets = page.getByRole('group', {
      name: '何km前の候補',
    })
    this.mileageBeforeExample = page.getByText(/^例: 3,000kmごと/)
    this.daysBeforeInput = page.getByLabel('点検時期の何日前に知らせるか')
    this.daysBeforeStepDownButton = page.getByRole('button', {
      name: '1日減らす',
    })
    this.daysBeforeStepUpButton = page.getByRole('button', {
      name: '1日増やす',
    })
    this.daysBeforePresets = page.getByRole('group', { name: '何日前の候補' })
    this.daysBeforeExample = page.getByText(/^例: 6ヶ月ごと/)
    this.saveButton = page.getByRole('button', { name: '保存' })
    this.savedToast = page.getByText('通知設定を保存しました')
  }

  /** 通知設定ページへ遷移する */
  async goto(): Promise<void> {
    await this.page.goto('/app/profile/notifications')
  }

  /** 保存ボタンを押し、保存できたことを知らせるトーストを待つ */
  async save(): Promise<void> {
    await this.saveButton.click()
    await this.savedToast.waitFor({ timeout: 15_000 })
  }
}
