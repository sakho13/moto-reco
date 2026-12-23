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
 * 保険の満了の通知は、既定がアプリ内・メールともオン、満了日の30日前。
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

  test('いつ知らせるかの例が、入力に合わせて変わる', async ({
    authenticatedPage,
  }) => {
    const settingsPage = new NotificationSettingsPage(authenticatedPage)
    await settingsPage.goto()
    await expect(settingsPage.mileageBeforeExample).toContainText(
      '前回から2,500kmで知らせます'
    )
    await expect(settingsPage.daysBeforeExample).toContainText(
      '6ヶ月後の14日前に知らせます'
    )

    await settingsPage.mileageBeforePresets
      .getByRole('button', { name: '1,000km' })
      .click()
    await expect(settingsPage.mileageBeforeExample).toContainText(
      '前回から2,000kmで知らせます'
    )
    await settingsPage.mileageBeforeInput.fill('3000')
    await expect(settingsPage.mileageBeforeExample).toContainText(
      '長すぎるため、前回から3,000kmで知らせます'
    )
    await settingsPage.mileageBeforeInput.fill('')
    await expect(settingsPage.mileageBeforeExample).toHaveCount(0)

    await settingsPage.daysBeforePresets
      .getByRole('button', { name: '30日' })
      .click()
    await expect(settingsPage.daysBeforeExample).toContainText(
      '6ヶ月後の30日前に知らせます'
    )
  })

  test('アプリ内もメールもオフの間は、知らせるタイミングの入力を出さず、値も変えない', async ({
    authenticatedPage,
  }) => {
    const settingsPage = new NotificationSettingsPage(authenticatedPage)
    await settingsPage.goto()
    await settingsPage.mileageBeforeInput.fill('50')

    await settingsPage.emailSwitch.uncheck()
    await expect(settingsPage.mileageBeforeInput).toBeVisible()
    await settingsPage.inAppSwitch.uncheck()
    await expect(settingsPage.mileageBeforeInput).toHaveCount(0)
    await expect(settingsPage.daysBeforeInput).toHaveCount(0)
    await settingsPage.save()

    await authenticatedPage.reload()
    await expect(settingsPage.inAppSwitch).not.toBeChecked()
    await expect(settingsPage.emailSwitch).not.toBeChecked()

    await settingsPage.inAppSwitch.check()
    await expect(settingsPage.mileageBeforeInput).toHaveValue('500')
    await expect(settingsPage.daysBeforeInput).toHaveValue('14')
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

  test('点検間隔の設定に今のタイミングが表示され、通知設定へ移動できる', async ({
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
    await expect(
      authenticatedPage.getByText('点検時期の500km前か14日前に知らせます')
    ).toBeVisible()

    await maintenanceSettingPage.notificationSettingsLink.click()
    await expect(authenticatedPage).toHaveURL(/\/app\/profile\/notifications$/)
    const settingsPage = new NotificationSettingsPage(authenticatedPage)
    await expect(settingsPage.heading).toBeVisible()

    await settingsPage.inAppSwitch.uncheck()
    await settingsPage.emailSwitch.uncheck()
    await settingsPage.save()
    await maintenanceSettingPage.goto(bikeId)
    await expect(
      authenticatedPage.getByText('点検時期の通知はオフです')
    ).toBeVisible()
  })

  test('保険の満了の通知は既定値が表示され、変えて保存してもメンテナンスの通知は変わらない', async ({
    authenticatedPage,
  }) => {
    const settingsPage = new NotificationSettingsPage(authenticatedPage)
    await settingsPage.goto()

    await expect(settingsPage.insuranceCardHeading).toBeVisible()
    await expect(settingsPage.insuranceInAppSwitch).toBeChecked()
    await expect(settingsPage.insuranceEmailSwitch).toBeChecked()
    await expect(settingsPage.insuranceDaysBeforeInput).toHaveValue('30')
    await expect(settingsPage.insuranceDaysBeforeExample).toHaveText(
      '例: 満了日が4月30日なら、3月31日に知らせます。'
    )

    await settingsPage.insuranceEmailSwitch.uncheck()
    await settingsPage.insuranceDaysBeforePresets
      .getByRole('button', { name: '60日' })
      .click()
    await expect(settingsPage.insuranceDaysBeforeExample).toHaveText(
      '例: 満了日が4月30日なら、3月1日に知らせます。'
    )
    await settingsPage.saveInsurance()

    await authenticatedPage.reload()
    await expect(settingsPage.insuranceDaysBeforeInput).toHaveValue('60')
    await expect(settingsPage.insuranceInAppSwitch).toBeChecked()
    await expect(settingsPage.insuranceEmailSwitch).not.toBeChecked()
    await expect(settingsPage.emailSwitch).toBeChecked()
    await expect(settingsPage.daysBeforeInput).toHaveValue('14')
  })

  test('保険の満了の何日前が範囲外なら、入力欄の下にエラーが表示され、保存されない', async ({
    authenticatedPage,
  }) => {
    const settingsPage = new NotificationSettingsPage(authenticatedPage)
    await settingsPage.goto()
    await expect(settingsPage.insuranceDaysBeforeInput).toHaveValue('30')

    await settingsPage.insuranceDaysBeforeInput.fill('91')
    await settingsPage.insuranceSaveButton.click()

    await expect(
      settingsPage.insuranceForm.getByText('何日前は90日以下にしてください')
    ).toBeVisible()
    await expect(settingsPage.savedToast).toHaveCount(0)
  })
})
