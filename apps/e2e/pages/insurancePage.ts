import { type Locator, type Page } from '@playwright/test'

type InsuranceTypeName = '自賠責保険' | '任意保険'

const SECTION_TEST_IDS: Record<InsuranceTypeName, string> = {
  自賠責保険: 'insurance-compulsory-section',
  任意保険: 'insurance-voluntary-section',
}

/**
 * 保険ページの Page Object Model
 *
 * @remarks
 * /app/my-bike/{id}/insurances に対応。
 * - 自賠責保険・任意保険のセクション（`InsuranceTypeSection`）。契約は満了日の新しい順
 * - 登録・編集・更新を登録のモーダル（`InsuranceFormModal`）
 */
export class InsurancePage {
  readonly page: Page
  readonly heading: Locator
  readonly notificationSettingsLink: Locator
  readonly dialog: Locator
  readonly startDateInput: Locator
  readonly endDateInput: Locator
  readonly insurerNameInput: Locator
  readonly premiumInput: Locator
  readonly coverageNoteInput: Locator
  readonly registerButton: Locator
  readonly saveButton: Locator
  readonly deleteButton: Locator

  constructor(page: Page) {
    this.page = page
    this.heading = page.getByRole('heading', { name: '保険', level: 1 })
    this.notificationSettingsLink = page.getByRole('link', {
      name: '通知設定',
    })
    this.dialog = page.getByRole('dialog')
    this.startDateInput = this.dialog.getByLabel('開始日')
    this.endDateInput = this.dialog.getByLabel('満了日')
    this.insurerNameInput = this.dialog.getByLabel('保険会社')
    this.premiumInput = this.dialog.getByLabel('保険料 (円)')
    this.coverageNoteInput = this.dialog.getByLabel('補償内容')
    this.registerButton = this.dialog.getByRole('button', { name: '登録する' })
    this.saveButton = this.dialog.getByRole('button', { name: '保存する' })
    this.deleteButton = this.dialog.getByRole('button', { name: '削除する' })
  }

  async goto(myUserBikeId: string): Promise<void> {
    await this.page.goto(`/app/my-bike/${myUserBikeId}/insurances`)
  }

  /** 種類ごとのセクション */
  section(typeName: InsuranceTypeName): Locator {
    return this.page.getByTestId(SECTION_TEST_IDS[typeName])
  }

  /** セクションの契約の行（満了日の新しい順） */
  rows(typeName: InsuranceTypeName): Locator {
    return this.section(typeName).getByRole('listitem')
  }

  /** 期間（`YYYY/MM/DD 〜 YYYY/MM/DD`）を含む契約の行 */
  row(typeName: InsuranceTypeName, period: string): Locator {
    return this.rows(typeName).filter({ hasText: period })
  }

  /** セクションの「〇〇を登録」ボタン */
  createButton(typeName: InsuranceTypeName): Locator {
    return this.section(typeName).getByRole('button', {
      name: `${typeName}を登録`,
    })
  }

  /** 契約の行の「編集」ボタン */
  editButton(typeName: InsuranceTypeName, period: string): Locator {
    return this.page.getByRole('button', {
      name: `${period}の${typeName}を編集`,
    })
  }

  /**
   * モーダルの入力値を送り、保存できたことを知らせるトーストを待つ
   *
   * @remarks
   * 続けて保存すると前のトーストが残っていることがあるため、先頭の1件で待つ。
   * 保存の完了はモーダルが閉じたことで確かめる。
   */
  async submit(button: Locator, toastText: string): Promise<void> {
    await button.click()
    await this.page.getByText(toastText).first().waitFor({ timeout: 15_000 })
    await this.dialog.waitFor({ state: 'detached' })
  }
}
