import { expect, test } from '@playwright/test'
import { createTestUserAndGetToken } from '../../helpers/authHelper'
import { createRandomEmail } from '../../helpers/createRandomEmail'
import { BASE_URL } from '../../helpers/env'
import { HomePage } from '../../pages/homePage'
import { LoginPage } from '../../pages/loginPage'
import { NotificationSettingsPage } from '../../pages/notificationSettingsPage'

const TEST_PASSWORD = 'password123'

/**
 * ログインフロー E2E テスト
 */
test.describe('ログインフロー', () => {
  let testEmail: string

  test.beforeEach(async () => {
    testEmail = createRandomEmail()
    const token = await createTestUserAndGetToken(testEmail, TEST_PASSWORD)

    // アプリにユーザーを登録
    const res = await fetch(`${BASE_URL}/api/v1/user/auth/register`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: 'E2Eテストユーザー' }),
      signal: AbortSignal.timeout(30_000),
    })
    if (!res.ok) {
      throw new Error(`ユーザー登録失敗: ${res.status}`)
    }
  })

  test('有効な認証情報でログインし、ホームへリダイレクトされる', async ({
    page,
  }) => {
    const loginPage = new LoginPage(page)
    await loginPage.goto()
    await loginPage.login(testEmail, TEST_PASSWORD)
    await loginPage.waitForRedirectToHome()

    await expect(page).toHaveURL(/\/app\/home/)
  })

  test('ログイン後にホームページのセクションが表示される', async ({ page }) => {
    const loginPage = new LoginPage(page)
    await loginPage.goto()
    await loginPage.login(testEmail, TEST_PASSWORD)
    await loginPage.waitForRedirectToHome()

    const homePage = new HomePage(page)
    await expect(homePage.gaugesSection).toBeVisible()
    await expect(homePage.actionsSection).toBeVisible()
    await expect(homePage.historySection).toBeVisible()
  })

  test('未ログインで開いたページへ、ログイン後に戻る', async ({ page }) => {
    const settingsPage = new NotificationSettingsPage(page)
    await settingsPage.goto()

    const loginPage = new LoginPage(page)
    await expect(loginPage.submitButton).toBeVisible()
    await loginPage.login(testEmail, TEST_PASSWORD)

    await expect(page).toHaveURL(/\/app\/profile\/notifications$/, {
      timeout: 15_000,
    })
    await expect(settingsPage.heading).toBeVisible()
  })

  test('戻り先のクエリも、ログイン後に引き継がれる', async ({ page }) => {
    await page.goto('/app/profile/account?from=email&item=oil')

    const loginPage = new LoginPage(page)
    await expect(loginPage.submitButton).toBeVisible()
    await loginPage.login(testEmail, TEST_PASSWORD)

    await expect(page).toHaveURL(
      /\/app\/profile\/account\?from=email&item=oil$/,
      { timeout: 15_000 }
    )
  })

  for (const redirect of ['https://example.com', '//example.com']) {
    test(`戻り先に外部のURL（${redirect}）を指定しても、ホームへ移る`, async ({
      page,
    }) => {
      await page.goto(`/app/login?redirect=${encodeURIComponent(redirect)}`)

      const loginPage = new LoginPage(page)
      await loginPage.login(testEmail, TEST_PASSWORD)
      await loginPage.waitForRedirectToHome()

      expect(new URL(page.url()).origin).toBe(new URL(BASE_URL).origin)
    })
  }

  test('無効なパスワードでログインエラーが表示される', async ({ page }) => {
    const loginPage = new LoginPage(page)
    await loginPage.goto()
    await loginPage.login(testEmail, 'wrongpassword')

    await expect(loginPage.errorMessage).toBeVisible()
    await expect(page).toHaveURL(/\/app\/login/)
  })
})
