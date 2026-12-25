import { expect, test } from '@playwright/test'
import { HomePage } from '../../pages/homePage'
import { ParkingSearchPage } from '../../pages/parkingSearchPage'

test.describe('駐車場さがし（未ログイン・ゲスト）', () => {
  test('未ログインではログイン画面へ移る', async ({ page }) => {
    await new ParkingSearchPage(page).goto()
    await expect(page).toHaveURL(/\/app\/login/, { timeout: 15_000 })
  })

  test('ゲストには入口が押せない状態で表示され、URLを開いても使えない', async ({
    page,
  }) => {
    await page.goto('/app/login')
    await page.getByRole('button', { name: /ゲスト/ }).click()
    await expect(page).toHaveURL(/\/app\/home/, { timeout: 15_000 })

    const homePage = new HomePage(page)
    await expect(homePage.disabledParkingButton).toBeDisabled()
    await expect(page.getByText('アカウントを登録すると使えます')).toBeVisible()

    const searchPage = new ParkingSearchPage(page)
    for (const path of ['', '/new', '/unknown']) {
      await page.goto(`/app/parking${path}`)
      await expect(searchPage.guestHeading).toBeVisible()
    }
    await expect(searchPage.heading).not.toBeVisible()
  })
})
