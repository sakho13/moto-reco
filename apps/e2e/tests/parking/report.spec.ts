import { expect, test } from '../../fixtures/authenticatedPage'
import { registerTestBike } from '../../helpers/bikeHelper'
import {
  createIsolatedLocation,
  prepareParkingMap,
  registerTestParkingPlace,
} from '../../helpers/parkingPlaceHelper'
import { ParkingDetailPage } from '../../pages/parkingDetailPage'
import { ParkingReportSheetPage } from '../../pages/parkingReportSheetPage'

test.describe('駐車の報告', () => {
  test('「置けた」を3タップで報告でき、判定に反映され、削除すると元に戻る', async ({
    authenticatedPage: page,
    authToken,
  }) => {
    await registerTestBike(authToken, {
      displacement: 400,
      nickname: '駐車テスト号',
    })
    const placeId = await registerTestParkingPlace(authToken, {
      ...createIsolatedLocation(),
      name: '報告テスト駐車場',
    })
    await prepareParkingMap(page, null)

    const detailPage = new ParkingDetailPage(page)
    const reportSheet = new ParkingReportSheetPage(page)
    await detailPage.goto(placeId)
    await expect(detailPage.fit).toContainText('情報なし')

    await detailPage.reportButton.click()
    await expect(reportSheet.submitButton).toBeDisabled()
    await reportSheet.parkedButton.click()
    await reportSheet.submitButton.click()

    await expect(page.getByText('報告しました')).toBeVisible()
    await expect(reportSheet.sheet).not.toBeVisible()
    await expect(detailPage.fit).toContainText('置けた実績あり')
    await expect(detailPage.reports).toContainText('自分')

    page.once('dialog', (dialog) => dialog.accept())
    await detailPage.deleteReportButton.click()
    await expect(detailPage.reports).toContainText('まだ報告がありません')
    await expect(detailPage.fit).toContainText('情報なし')
  })

  test('「置けなかった」は理由を選ぶまで送れず、くわしい条件も一緒に送れる', async ({
    authenticatedPage: page,
    authToken,
  }) => {
    await registerTestBike(authToken, {
      displacement: 400,
      nickname: '駐車テスト号',
    })
    const placeId = await registerTestParkingPlace(authToken, {
      ...createIsolatedLocation(),
      name: '報告テスト駐車場',
    })
    await prepareParkingMap(page, null)

    const detailPage = new ParkingDetailPage(page)
    const reportSheet = new ParkingReportSheetPage(page)
    await detailPage.goto(placeId)
    await detailPage.reportButton.click()
    await reportSheet.notParkedButton.click()
    await expect(reportSheet.submitButton).toBeDisabled()
    await reportSheet.selectChip('理由', '狭くて入れない')
    await reportSheet.detailToggle.click()
    await reportSheet.selectChip('屋根', '屋根あり')
    await reportSheet.commentInput.fill('柱の間が狭いです')
    await reportSheet.submitButton.click()

    await expect(detailPage.fit).toContainText(
      '251〜400ccで「狭くて入れない」の報告があります'
    )
    await expect(detailPage.condition('屋根')).toContainText('屋根あり')
    await expect(detailPage.reports).toContainText('柱の間が狭いです')
  })
})
