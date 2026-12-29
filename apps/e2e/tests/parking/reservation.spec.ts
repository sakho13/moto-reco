import { expect, test } from '../../fixtures/authenticatedPage'
import { registerTestBike } from '../../helpers/bikeHelper'
import {
  createIsolatedLocation,
  moveNorth,
  prepareParkingMap,
  registerTestParkingPlace,
} from '../../helpers/parkingPlaceHelper'
import { ParkingDetailPage } from '../../pages/parkingDetailPage'
import { ParkingRegisterPage } from '../../pages/parkingRegisterPage'
import { ParkingReportSheetPage } from '../../pages/parkingReportSheetPage'
import { ParkingSearchPage } from '../../pages/parkingSearchPage'

test.describe('予約制の駐車場', () => {
  test('地図・一覧・詳細に注意が出て、絞り込みで除ける', async ({
    authenticatedPage: page,
    authToken,
  }) => {
    const location = createIsolatedLocation()
    await registerTestBike(authToken, {
      displacement: 400,
      nickname: '駐車テスト号',
    })
    await registerTestParkingPlace(authToken, {
      ...moveNorth(location, 300),
      name: '予約の駐車場',
      reservation: 'REQUIRED',
    })
    await registerTestParkingPlace(authToken, {
      ...moveNorth(location, 800),
      name: 'ふつうの駐車場',
    })
    await prepareParkingMap(page, location)

    const searchPage = new ParkingSearchPage(page)
    await searchPage.goto()
    await expect(searchPage.pin('予約の駐車場、情報なし、予約制')).toBeVisible()

    await searchPage.showList()
    await expect(searchPage.listItem('予約の駐車場')).toContainText('予約制')
    await expect(searchPage.listItem('ふつうの駐車場')).not.toContainText(
      '予約制'
    )
    await searchPage.noReservationFilter.click()
    await expect(searchPage.listItem('予約の駐車場')).not.toBeVisible()
    await expect(searchPage.listItem('ふつうの駐車場')).toBeVisible()

    await searchPage.noReservationFilter.click()
    await searchPage.listItem('予約の駐車場').click()
    const detailPage = new ParkingDetailPage(page)
    await expect(detailPage.reservationNotice).toContainText(
      '現地で空いて見えても'
    )
    await expect(detailPage.condition('駐車の予約')).toContainText('必要')
  })

  test('登録時に「不要」でも、「予約制だった」の報告で注意が出る', async ({
    authenticatedPage: page,
  }) => {
    await prepareParkingMap(page, createIsolatedLocation())

    const registerPage = new ParkingRegisterPage(page)
    await registerPage.goto()
    await expect(registerPage.map.locator('.leaflet-interactive')).toBeVisible()
    await registerPage.nameInput.fill('予約制になった駐車場')
    await page
      .getByRole('group', { name: '駐車の予約' })
      .getByRole('button', { name: '不要' })
      .click()
    await registerPage.submitButton.click()
    await registerPage.waitForDetail()

    const detailPage = new ParkingDetailPage(page)
    await expect(detailPage.condition('駐車の予約')).toContainText('不要')
    await expect(detailPage.reservationNotice).not.toBeVisible()

    const reportSheet = new ParkingReportSheetPage(page)
    await detailPage.reportButton.click()
    await reportSheet.notParkedButton.click()
    await reportSheet.selectChip('理由', '予約制だった')
    await reportSheet.submitButton.click()

    await expect(detailPage.reservationNotice).toBeVisible()
    await expect(detailPage.condition('駐車の予約')).toContainText('必要')
  })
})
