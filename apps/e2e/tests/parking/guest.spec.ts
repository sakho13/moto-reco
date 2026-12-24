import { expect, test } from '../../fixtures/authenticatedPage'
import {
  createIsolatedLocation,
  prepareParkingMap,
  registerTestParkingPlace,
} from '../../helpers/parkingPlaceHelper'
import { ParkingDetailPage } from '../../pages/parkingDetailPage'
import { ParkingSearchPage } from '../../pages/parkingSearchPage'

test.describe('駐車場さがし（未ログイン・ゲスト）', () => {
  test('未ログインではログイン画面へ移る', async ({ page }) => {
    await new ParkingSearchPage(page).goto()
    await expect(page).toHaveURL(/\/app\/login/, { timeout: 15_000 })
  })

  test('ゲストは検索と閲覧ができ、報告しようとすると登録を案内される', async ({
    page,
    authenticatedPage: _,
    authToken,
    browser,
  }) => {
    const location = createIsolatedLocation()
    await registerTestParkingPlace(authToken, {
      ...location,
      name: 'ゲストが見る駐車場',
    })

    const guestContext = await browser.newContext({
      baseURL: new URL(page.url()).origin,
    })
    const guestPage = await guestContext.newPage()
    await prepareParkingMap(guestPage, location)
    await guestPage.goto('/app/login')
    await guestPage.getByRole('button', { name: /ゲスト/ }).click()
    await expect(guestPage).toHaveURL(/\/app\/home/, { timeout: 15_000 })

    const searchPage = new ParkingSearchPage(guestPage)
    await searchPage.goto()
    await searchPage.pin('ゲストが見る駐車場').click()

    const detailPage = new ParkingDetailPage(guestPage)
    await expect(detailPage.placeName('ゲストが見る駐車場')).toBeVisible()
    await detailPage.reportButton.click()
    await expect(detailPage.guestSheet).toBeVisible()
    await guestContext.close()
  })
})
