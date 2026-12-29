import { expect, test } from '../../fixtures/authenticatedPage'
import { registerTestBike } from '../../helpers/bikeHelper'
import {
  createIsolatedLocation,
  moveNorth,
  prepareParkingMap,
  registerTestParkingPlace,
  registerTestParkingReport,
} from '../../helpers/parkingPlaceHelper'
import { HomePage } from '../../pages/homePage'
import { ParkingDetailPage } from '../../pages/parkingDetailPage'
import { ParkingSearchPage } from '../../pages/parkingSearchPage'

test.describe('駐車場さがし', () => {
  test('ホームから現在地周辺を検索し、近い順の一覧と詳細を見られる', async ({
    authenticatedPage: page,
    authToken,
  }) => {
    const location = createIsolatedLocation()
    const myUserBikeId = await registerTestBike(authToken, {
      displacement: 400,
      nickname: '駐車テスト号',
    })
    await registerTestParkingPlace(authToken, {
      ...moveNorth(location, 800),
      name: '遠い駐車場',
    })
    const nearId = await registerTestParkingPlace(authToken, {
      ...moveNorth(location, 300),
      name: '近い駐車場',
      isAllDay: true,
    })
    await registerTestParkingReport(authToken, nearId, {
      myUserBikeId,
      isCovered: true,
    })
    await registerTestParkingPlace(authToken, {
      ...moveNorth(location, 500),
      kind: 'LODGING',
      name: '近くの宿',
      lodgingParkingLocation: 'ON_SITE',
    })
    await prepareParkingMap(page, location)

    const homePage = new HomePage(page)
    await homePage.goto()
    await homePage.parkingLink.click()

    const searchPage = new ParkingSearchPage(page)
    await expect(searchPage.status).toContainText('2件・近い順（半径3km）')
    await expect(searchPage.pin('近い駐車場、置けた実績あり')).toBeVisible()
    await expect(searchPage.pin('遠い駐車場、情報なし')).toBeVisible()

    await searchPage.showList()
    const items = searchPage.list.getByRole('link')
    await expect(items).toHaveCount(2)
    await expect(items.nth(0)).toContainText('近い駐車場')
    await expect(items.nth(0)).toContainText('300m')
    await expect(items.nth(0)).toContainText('屋根あり・24時間')
    await expect(items.nth(1)).toContainText('遠い駐車場')

    await searchPage.lodgingTab.click()
    await expect(items).toHaveCount(1)
    await expect(items.first()).toContainText('近くの宿')
    await expect(items.first()).toContainText('敷地内')

    // 詳細から戻っても、種類と一覧の表示が保たれる
    await items.first().click()
    const detailPage = new ParkingDetailPage(page)
    await expect(detailPage.placeName('近くの宿')).toBeVisible()
    await detailPage.backButton.click()
    await expect(searchPage.listItem('近くの宿')).toBeVisible()
  })

  test('愛車で置けない場所は最初は隠れ、絞り込みを外すと表示される', async ({
    authenticatedPage: page,
    authToken,
  }) => {
    const location = createIsolatedLocation()
    await registerTestBike(authToken, {
      displacement: 400,
      nickname: '駐車テスト号',
    })
    const placeId = await registerTestParkingPlace(authToken, {
      ...location,
      name: '125ccまでの駐輪場',
    })
    await registerTestParkingReport(authToken, placeId, {
      displacementLimit: 'UP_TO_125',
      isCovered: false,
    })
    await prepareParkingMap(page, location)

    const searchPage = new ParkingSearchPage(page)
    await searchPage.goto()
    await expect(searchPage.status).toContainText('置けない1件を非表示')

    await searchPage.fitFilter.click()
    await searchPage.showList()
    await expect(searchPage.listItem('125ccまでの駐輪場')).toContainText(
      '置けない'
    )

    await searchPage.coveredFilter.click()
    await expect(page.getByText('条件に合う場所がありません')).toBeVisible()
  })

  test('0件のときは範囲を広げて検索できる', async ({
    authenticatedPage: page,
    authToken,
  }) => {
    const location = createIsolatedLocation()
    await registerTestParkingPlace(authToken, {
      ...moveNorth(location, 8000),
      name: '8km先の駐車場',
    })
    await prepareParkingMap(page, location)

    const searchPage = new ParkingSearchPage(page)
    await searchPage.goto()
    await expect(searchPage.emptyRegisterButton).toBeVisible()
    await searchPage.widenButton.click()
    await expect(searchPage.status).toContainText('1件・近い順（半径10km）')
  })

  test('地図を動かすと、その場所で再検索できる', async ({
    authenticatedPage: page,
    authToken,
  }) => {
    const location = createIsolatedLocation()
    await registerTestParkingPlace(authToken, {
      ...moveNorth(location, 4500),
      name: '北の駐車場',
    })
    await prepareParkingMap(page, location)

    const searchPage = new ParkingSearchPage(page)
    await searchPage.goto()
    await expect(searchPage.status).toContainText('0件')
    await expect(searchPage.searchAreaButton).not.toBeVisible()

    await searchPage.dragMap(0, 150)
    await searchPage.searchAreaButton.click()
    await expect(searchPage.pin('北の駐車場')).toBeVisible()
    await expect(searchPage.searchAreaButton).not.toBeVisible()
  })

  test('位置情報を使えないときは、地図で選んだ場所のまわりを探せる', async ({
    authenticatedPage: page,
  }) => {
    await prepareParkingMap(page, null)
    const searchPage = new ParkingSearchPage(page)
    await searchPage.goto()

    await expect(searchPage.locationUnavailableMessage).toBeVisible()
    await expect(searchPage.status).toContainText('まだ検索していません')
    await searchPage.searchAreaButton.click()
    await expect(searchPage.status).toContainText('半径20km')
    await expect(searchPage.locationUnavailableMessage).not.toBeVisible()
  })

  test('愛車が未登録なら、判定をしていないことを案内する', async ({
    authenticatedPage: page,
    authToken,
  }) => {
    const location = createIsolatedLocation()
    await registerTestParkingPlace(authToken, {
      ...location,
      name: '判定なしの駐車場',
    })
    await prepareParkingMap(page, location)

    const homePage = new HomePage(page)
    await homePage.goto()
    await homePage.parkingLink.click()

    const searchPage = new ParkingSearchPage(page)
    await expect(page.getByText('愛車が未登録のため')).toBeVisible()
    await expect(searchPage.fitFilter).not.toBeVisible()
    await expect(searchPage.pin('判定なしの駐車場')).toBeVisible()
  })
})
