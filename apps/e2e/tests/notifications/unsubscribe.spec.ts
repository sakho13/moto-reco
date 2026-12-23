import { expect, test } from '../../fixtures/authenticatedPage'
import { createUnsubscribeToken } from '../../helpers/unsubscribeHelper'
import { NotificationSettingsPage } from '../../pages/notificationSettingsPage'
import { UnsubscribePage } from '../../pages/unsubscribePage'

/**
 * お知らせメールの停止 E2E テスト
 */
test.describe('お知らせメールの停止', () => {
  test('ログインせずに止めると、通知設定のメールだけがオフになる', async ({
    authenticatedPage,
    authToken,
    browser,
  }) => {
    const token = await createUnsubscribeToken(authToken)
    const guestContext = await browser.newContext()
    const unsubscribePage = new UnsubscribePage(await guestContext.newPage())
    const settingsPage = new NotificationSettingsPage(authenticatedPage)

    // 開いただけでは止まらない
    await unsubscribePage.goto(token)
    await expect(unsubscribePage.stopButton).toBeVisible()
    await settingsPage.goto()
    await expect(settingsPage.emailSwitch).toBeChecked()

    await unsubscribePage.stopButton.click()
    await expect(unsubscribePage.stoppedMessage).toBeVisible()
    await expect(unsubscribePage.quitLink).toBeVisible()

    await settingsPage.goto()
    await expect(settingsPage.emailSwitch).not.toBeChecked()
    await expect(settingsPage.inAppSwitch).toBeChecked()

    await unsubscribePage.notificationSettingsLink.click()
    await expect(unsubscribePage.page).toHaveURL(
      /\/app\/login\?redirect=%2Fapp%2Fprofile%2Fnotifications$/
    )
    await guestContext.close()
  })

  test('保険の満了のメールのリンクから止めると、保険の満了の通知のメールだけがオフになる', async ({
    authenticatedPage,
    authToken,
    browser,
  }) => {
    const token = await createUnsubscribeToken(authToken, 'insurance')
    const guestContext = await browser.newContext()
    const unsubscribePage = new UnsubscribePage(await guestContext.newPage())

    await unsubscribePage.goto(token, 'insurance')
    await expect(
      unsubscribePage.page.getByText(
        '保険の満了が近いことをお知らせするメールを止めます。'
      )
    ).toBeVisible()
    await unsubscribePage.stopButton.click()
    await expect(unsubscribePage.insuranceStoppedMessage).toBeVisible()

    const settingsPage = new NotificationSettingsPage(authenticatedPage)
    await settingsPage.goto()
    await expect(settingsPage.insuranceEmailSwitch).not.toBeChecked()
    await expect(settingsPage.insuranceInAppSwitch).toBeChecked()
    await expect(settingsPage.emailSwitch).toBeChecked()
    await guestContext.close()
  })

  test('メンテナンス通知のトークンでは、保険の満了のメールは止められない', async ({
    page,
    authToken,
    authenticatedPage,
  }) => {
    const token = await createUnsubscribeToken(authToken)
    const unsubscribePage = new UnsubscribePage(page)

    await unsubscribePage.goto(token, 'insurance')
    await unsubscribePage.stopButton.click()

    await expect(unsubscribePage.errorMessage).toContainText(
      'リンクが正しくありません'
    )
    await expect(unsubscribePage.insuranceStoppedMessage).toHaveCount(0)

    const settingsPage = new NotificationSettingsPage(authenticatedPage)
    await settingsPage.goto()
    await expect(settingsPage.insuranceEmailSwitch).toBeChecked()
  })

  test('メールソフトがヘッダーのURLをブラウザで開くと、停止の画面が表示される', async ({
    page,
    authToken,
    authenticatedPage,
  }) => {
    const token = await createUnsubscribeToken(authToken)

    await page.goto(
      `/api/v1/user/notification-settings/unsubscribe?token=${token}`
    )

    const unsubscribePage = new UnsubscribePage(page)
    await expect(page).toHaveURL(/\/app\/unsubscribe\?token=/)
    await expect(unsubscribePage.stopButton).toBeVisible()

    const settingsPage = new NotificationSettingsPage(authenticatedPage)
    await settingsPage.goto()
    await expect(settingsPage.emailSwitch).toBeChecked()
  })

  test('正しくないトークンではエラーが表示され、止まらない', async ({
    page,
  }) => {
    const unsubscribePage = new UnsubscribePage(page)
    await unsubscribePage.goto('invalid.token')
    await unsubscribePage.stopButton.click()

    await expect(unsubscribePage.errorMessage).toContainText(
      'リンクが正しくありません'
    )
    await expect(unsubscribePage.stoppedMessage).toHaveCount(0)
  })

  test('トークンがないURLでは、止めるボタンを表示しない', async ({ page }) => {
    await page.goto('/app/unsubscribe')

    const unsubscribePage = new UnsubscribePage(page)
    await expect(unsubscribePage.heading).toBeVisible()
    await expect(unsubscribePage.errorMessage).toContainText(
      'URLが正しくありません'
    )
    await expect(unsubscribePage.stopButton).toHaveCount(0)
  })
})
