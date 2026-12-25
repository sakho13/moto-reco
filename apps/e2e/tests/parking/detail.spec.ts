import { expect, test } from '../../fixtures/authenticatedPage'
import { registerTestBike } from '../../helpers/bikeHelper'
import {
  createIsolatedLocation,
  prepareParkingMap,
  registerTestParkingPlace,
  registerTestParkingReport,
} from '../../helpers/parkingPlaceHelper'
import { ParkingDetailPage } from '../../pages/parkingDetailPage'

test.describe('駐車場の詳細', () => {
  test('判定の理由・条件・経路のリンクが表示される', async ({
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
      name: '詳細テスト駐車場',
      feeNote: '1時間100円',
    })
    await registerTestParkingReport(authToken, placeId, {
      displacementLimit: 'UP_TO_125',
      isCovered: true,
    })
    await prepareParkingMap(page, null)

    const detailPage = new ParkingDetailPage(page)
    await detailPage.goto(placeId)

    await expect(detailPage.placeName('詳細テスト駐車場')).toBeVisible()
    await expect(detailPage.fit).toContainText('置けない')
    await expect(detailPage.fit).toContainText('125ccまでの制限があります')
    await expect(detailPage.condition('屋根')).toContainText('屋根あり')
    await expect(detailPage.condition('屋根')).toContainText('1人中1人')
    await expect(detailPage.condition('路面')).toContainText('情報なし')
    await expect(detailPage.condition('料金')).toContainText('1時間100円')
    // 出発地（利用者の位置）を渡さない
    await expect(detailPage.routeLink).toHaveAttribute(
      'href',
      `https://www.google.com/maps/dir/?api=1&destination=${location.latitude},${location.longitude}`
    )
  })

  test('問題を1回だけ報告できる', async ({
    authenticatedPage: page,
    authToken,
  }) => {
    const placeId = await registerTestParkingPlace(authToken, {
      ...createIsolatedLocation(),
      name: '通報テスト駐車場',
    })
    await prepareParkingMap(page, null)

    const detailPage = new ParkingDetailPage(page)
    await detailPage.goto(placeId)
    await detailPage.flag('存在しない')

    await expect(page.getByText('問題を報告しました')).toBeVisible()
    await expect(detailPage.flaggedButton).toBeDisabled()
  })

  test('存在しない場所はエラーを表示する', async ({
    authenticatedPage: page,
  }) => {
    const detailPage = new ParkingDetailPage(page)
    await detailPage.goto('unknown')
    await expect(page.getByText('場所が見つかりません')).toBeVisible()
  })
})
