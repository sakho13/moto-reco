import { type Locator, type Page } from '@playwright/test'

/**
 * 通知設定ページの Page Object Model
 *
 * @remarks
 * /app/profile/notifications に対応。
 * - メンテナンスの通知カード (BaseCard title="メンテナンスの通知")
 *   - 知らせ方のスイッチ（アプリ内・メール）
 *   - 何km前・何日前の入力ダイヤル（− / ＋ と候補、入力に連動する例）
 * - 保険の満了の通知カード (BaseCard title="保険の満了の通知")
 *   - 知らせ方のスイッチ（アプリ内・メール）
 *   - 満了日の何日前の入力ダイヤル
 *
 * 2つのカードは同じ文言のスイッチと保存ボタンを持つため、
 * フォームの data-testid でスコープする。
 */
export class NotificationSettingsPage {
  readonly page: Page
  readonly backButton: Locator
  readonly heading: Locator
  readonly maintenanceCardHeading: Locator
  readonly maintenanceForm: Locator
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
  readonly insuranceCardHeading: Locator
  readonly insuranceForm: Locator
  readonly insuranceInAppSwitch: Locator
  readonly insuranceEmailSwitch: Locator
  readonly insuranceDaysBeforeInput: Locator
  readonly insuranceDaysBeforePresets: Locator
  readonly insuranceDaysBeforeExample: Locator
  readonly insuranceSaveButton: Locator

  constructor(page: Page) {
    this.page = page
    this.backButton = page.getByRole('button', { name: '戻る' })
    this.heading = page.getByRole('heading', { name: '通知設定', exact: true })
    this.maintenanceCardHeading = page.getByRole('heading', {
      name: 'メンテナンスの通知',
    })
    this.maintenanceForm = page.getByTestId('maintenance-reminder-setting-form')
    const form = this.maintenanceForm
    this.inAppSwitch = form.getByRole('switch', { name: 'アプリ内で知らせる' })
    this.emailSwitch = form.getByRole('switch', { name: 'メールで知らせる' })
    this.emailMissingNote = form.getByText(
      '通知用メールアドレスが設定されていないため、メールは届きません'
    )
    this.emailMissingProfileLink = form.getByRole('link', {
      name: 'プロフィールで設定する',
    })
    this.mileageBeforeInput = form.getByLabel('点検時期の何km前に知らせるか')
    this.mileageBeforeStepDownButton = form.getByRole('button', {
      name: '100km減らす',
    })
    this.mileageBeforeStepUpButton = form.getByRole('button', {
      name: '100km増やす',
    })
    this.mileageBeforePresets = form.getByRole('group', {
      name: '何km前の候補',
    })
    this.mileageBeforeExample = form.getByText(/^例: 3,000kmごと/)
    this.daysBeforeInput = form.getByLabel('点検時期の何日前に知らせるか')
    this.daysBeforeStepDownButton = form.getByRole('button', {
      name: '1日減らす',
    })
    this.daysBeforeStepUpButton = form.getByRole('button', {
      name: '1日増やす',
    })
    this.daysBeforePresets = form.getByRole('group', { name: '何日前の候補' })
    this.daysBeforeExample = form.getByText(/^例: 6ヶ月ごと/)
    this.saveButton = form.getByRole('button', { name: '保存' })
    this.savedToast = page.getByText('通知設定を保存しました')

    this.insuranceCardHeading = page.getByRole('heading', {
      name: '保険の満了の通知',
    })
    this.insuranceForm = page.getByTestId('insurance-reminder-setting-form')
    this.insuranceInAppSwitch = this.insuranceForm.getByRole('switch', {
      name: 'アプリ内で知らせる',
    })
    this.insuranceEmailSwitch = this.insuranceForm.getByRole('switch', {
      name: 'メールで知らせる',
    })
    this.insuranceDaysBeforeInput = this.insuranceForm.getByLabel(
      '満了日の何日前に知らせるか'
    )
    this.insuranceDaysBeforePresets = this.insuranceForm.getByRole('group', {
      name: '満了日の何日前の候補',
    })
    this.insuranceDaysBeforeExample =
      this.insuranceForm.getByText(/^例: 満了日が4月30日なら/)
    this.insuranceSaveButton = this.insuranceForm.getByRole('button', {
      name: '保存',
    })
  }

  /** 通知設定ページへ遷移する */
  async goto(): Promise<void> {
    await this.page.goto('/app/profile/notifications')
  }

  /** メンテナンスの通知の保存ボタンを押し、保存できたことを知らせるトーストを待つ */
  async save(): Promise<void> {
    await this.saveButton.click()
    await this.savedToast.waitFor({ timeout: 15_000 })
  }

  /** 保険の満了の通知の保存ボタンを押し、保存できたことを知らせるトーストを待つ */
  async saveInsurance(): Promise<void> {
    await this.insuranceSaveButton.click()
    await this.savedToast.waitFor({ timeout: 15_000 })
  }
}
