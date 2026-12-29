import { expect, test } from '../../fixtures/authenticatedPage'
import { registerTestBike } from '../../helpers/bikeHelper'
import {
  createIsolatedLocation,
  prepareParkingMap,
  registerTestParkingPlace,
} from '../../helpers/parkingPlaceHelper'
import { ParkingDetailPage } from '../../pages/parkingDetailPage'
import { ParkingRegisterPage } from '../../pages/parkingRegisterPage'
import { ParkingReportSheetPage } from '../../pages/parkingReportSheetPage'
import { ParkingSearchPage } from '../../pages/parkingSearchPage'

test.describe('駐車場の登録', () => {
  test('検索結果にない場所を登録し、続けて報告できる', async ({
    authenticatedPage: page,
    authToken,
  }) => {
    await registerTestBike(authToken, {
      displacement: 400,
      nickname: '駐車テスト号',
    })
    await prepareParkingMap(page, createIsolatedLocation())

    const searchPage = new ParkingSearchPage(page)
    await searchPage.goto()
    await searchPage.emptyRegisterButton.click()

    const registerPage = new ParkingRegisterPage(page)
    await expect(registerPage.heading).toBeVisible()
    await registerPage.submitButton.click()
    await expect(page.getByText('名前を入力してください')).toBeVisible()

    await registerPage.nameInput.fill('新しい駐車場')
    await registerPage.feeInput.fill('無料')
    await registerPage.reportCheckbox.check()
    await registerPage.submitButton.click()

    const reportSheet = new ParkingReportSheetPage(page)
    await reportSheet.parkedButton.click()
    await reportSheet.submitButton.click()

    const detailPage = new ParkingDetailPage(page)
    await registerPage.waitForDetail()
    await expect(detailPage.placeName('新しい駐車場')).toBeVisible()
    await expect(detailPage.fit).toContainText('置けた実績あり')
  })

  test('近くに同じ種類の場所があるときは、確認してから登録する', async ({
    authenticatedPage: page,
    authToken,
  }) => {
    const location = createIsolatedLocation()
    await registerTestParkingPlace(authToken, {
      ...location,
      name: '登録済みの駐車場',
    })
    await prepareParkingMap(page, location)

    const registerPage = new ParkingRegisterPage(page)
    await registerPage.goto()
    await expect(registerPage.map.locator('.leaflet-interactive')).toBeVisible()
    await registerPage.nameInput.fill('すぐ隣の駐車場')
    await registerPage.submitButton.click()

    await expect(registerPage.duplicateSheet).toContainText('登録済みの駐車場')
    await registerPage.forceCreateButton.click()
    await registerPage.waitForDetail()
    await expect(
      new ParkingDetailPage(page).placeName('すぐ隣の駐車場')
    ).toBeVisible()
  })
})
