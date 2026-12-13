import { expect, test } from '../../fixtures/authenticatedPage'
import { registerTestBike } from '../../helpers/bikeHelper'
import { MaintenanceSettingPage } from '../../pages/maintenanceSettingPage'
import { NotificationSettingsPage } from '../../pages/notificationSettingsPage'
import { ProfilePage } from '../../pages/profilePage'

/**
 * 通知設定 E2E テスト
 *
 * @remarks
 * メンテナンスの通知の知らせ方（アプリ内・メール）と、何km前・何日前に知らせるかを変える。
 * 既定はアプリ内・メールともオン、500km前、14日前。
 */
test.describe('通知設定', () => {
  test('保存していないユーザーには既定値が表示される', async ({
    authenticatedPage,
  }) => {
    const settingsPage = new NotificationSettingsPage(authenticatedPage)
    await settingsPage.goto()

    await expect(settingsPage.heading).toBeVisible()
    await expect(settingsPage.maintenanceCardHeading).toBeVisible()
    await expect(settingsPage.inAppSwitch).toBeChecked()
    await expect(settingsPage.emailSwitch).toBeChecked()
    await expect(settingsPage.mileageBeforeInput).toHaveValue('500')
    await expect(settingsPage.daysBeforeInput).toHaveValue('14')
    // 登録時のメールアドレスが通知用メールアドレスになっている
    await expect(settingsPage.emailMissingNote).toHaveCount(0)
  })

  test('変更して保存すると、再読み込みしても保持される', async ({
    authenticatedPage,
  }) => {
    const settingsPage = new NotificationSettingsPage(authenticatedPage)
    await settingsPage.goto()
    await expect(settingsPage.mileageBeforeInput).toHaveValue('500')

    await settingsPage.emailSwitch.uncheck()
    await settingsPage.mileageBeforeStepUpButton.click()
    await expect(settingsPage.mileageBeforeInput).toHaveValue('600')
    await settingsPage.daysBeforePresets
      .getByRole('button', { name: '30日' })
      .click()
    await expect(settingsPage.daysBeforeInput).toHaveValue('30')
    await settingsPage.save()

    await authenticatedPage.reload()

    await expect(settingsPage.mileageBeforeInput).toHaveValue('600')
    await expect(settingsPage.daysBeforeInput).toHaveValue('30')
    await expect(settingsPage.inAppSwitch).toBeChecked()
    await expect(settingsPage.emailSwitch).not.toBeChecked()
  })

  test('範囲の端では − / ＋ が押せない', async ({ authenticatedPage }) => {
    const settingsPage = new NotificationSettingsPage(authenticatedPage)
    await settingsPage.goto()
    await expect(settingsPage.mileageBeforeInput).toHaveValue('500')

    await settingsPage.mileageBeforeInput.fill('5000')
    await expect(settingsPage.mileageBeforeStepUpButton).toBeDisabled()
    await expect(settingsPage.mileageBeforeStepDownButton).toBeEnabled()

    await settingsPage.mileageBeforeInput.fill('100')
    await expect(settingsPage.mileageBeforeStepDownButton).toBeDisabled()
    await expect(settingsPage.mileageBeforeStepUpButton).toBeEnabled()

    await settingsPage.daysBeforeInput.fill('60')
    await expect(settingsPage.daysBeforeStepUpButton).toBeDisabled()
    await expect(settingsPage.daysBeforeStepDownButton).toBeEnabled()

    await settingsPage.daysBeforeInput.fill('1')
    await expect(settingsPage.daysBeforeStepDownButton).toBeDisabled()
    await expect(settingsPage.daysBeforeStepUpButton).toBeEnabled()
  })

  test('範囲外の値を入力すると入力欄の下にエラーが表示され、保存されない', async ({
    authenticatedPage,
  }) => {
    const settingsPage = new NotificationSettingsPage(authenticatedPage)
    await settingsPage.goto()
    await expect(settingsPage.mileageBeforeInput).toHaveValue('500')

    await settingsPage.mileageBeforeInput.fill('50')
    await settingsPage.daysBeforeInput.fill('61')
    await settingsPage.saveButton.click()

    await expect(
      authenticatedPage.getByText('何km前は100km以上にしてください')
    ).toBeVisible()
    await expect(
      authenticatedPage.getByText('何日前は60日以下にしてください')
    ).toBeVisible()
    await expect(settingsPage.savedToast).toHaveCount(0)

    await authenticatedPage.reload()
    await expect(settingsPage.mileageBeforeInput).toHaveValue('500')
    await expect(settingsPage.daysBeforeInput).toHaveValue('14')
  })

  test('通知用メールアドレスがないと、メールが届かないことと設定先が表示される', async ({
    authenticatedPage,
  }) => {
    const profilePage = new ProfilePage(authenticatedPage)
    await profilePage.goto()
    await profilePage.editProfile({ notificationEmail: '' })

    const settingsPage = new NotificationSettingsPage(authenticatedPage)
    await settingsPage.goto()
    await expect(settingsPage.emailSwitch).toBeChecked()
    await expect(settingsPage.emailMissingNote).toBeVisible()

    // メールをオフにすると案内は消える
    await settingsPage.emailSwitch.uncheck()
    await expect(settingsPage.emailMissingNote).toHaveCount(0)
    await settingsPage.emailSwitch.check()

    await settingsPage.emailMissingProfileLink.click()
    await expect(authenticatedPage).toHaveURL(/\/app\/profile$/)
  })

  test('プロフィールの「通知設定」から開け、戻るでプロフィールに戻る', async ({
    authenticatedPage,
  }) => {
    const profilePage = new ProfilePage(authenticatedPage)
    await profilePage.goto()

    await profilePage.notificationSettingsLink.click()
    await expect(authenticatedPage).toHaveURL(/\/app\/profile\/notifications$/)
    const settingsPage = new NotificationSettingsPage(authenticatedPage)
    await expect(settingsPage.heading).toBeVisible()

    await settingsPage.backButton.click()
    await expect(authenticatedPage).toHaveURL(/\/app\/profile$/)
  })

  test('点検間隔の設定から通知設定へ移動できる', async ({
    authenticatedPage,
    authToken,
  }) => {
    const bikeId = await registerTestBike(authToken, {
      displacement: 400,
      totalMileage: 10000,
      nickname: 'テスト号',
    })

    const maintenanceSettingPage = new MaintenanceSettingPage(authenticatedPage)
    await maintenanceSettingPage.goto(bikeId)
    await expect(maintenanceSettingPage.heading).toBeVisible()

    await maintenanceSettingPage.notificationSettingsLink.click()
    await expect(authenticatedPage).toHaveURL(/\/app\/profile\/notifications$/)
    await expect(
      new NotificationSettingsPage(authenticatedPage).heading
    ).toBeVisible()
  })
})
