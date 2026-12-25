import { expect, test } from '../../fixtures/authenticatedPage'
import { registerTestBike } from '../../helpers/bikeHelper'
import { registerTestFuelLog } from '../../helpers/fuelLogHelper'
import { AwardBookPage } from '../../pages/awardBookPage'
import { HomePage } from '../../pages/homePage'

/**
 * バッジコレクション（バッジの一覧）E2E テスト
 *
 * @remarks
 * Issue #705。バッジの総数は、ライダーのバッジ29個（給油回数7・ツーリング回数6・寄り道5・
 * ツーリング走行距離6・愛車の登録5）と、手元にある愛車1台ごとのバッジ6個（愛車総走行距離）の合計。
 */
test.describe('バッジコレクション', () => {
  test('記録がないときは、ライダーのバッジがすべて未獲得で、愛車の登録を促す', async ({
    authenticatedPage: page,
  }) => {
    const awardBook = new AwardBookPage(page)
    await awardBook.goto()

    await expect(awardBook.heading).toBeVisible()
    await expect(awardBook.cover).toContainText(/集めたバッジ\s*0\s*／29/)
    await expect(awardBook.riderSectionHeading).toBeVisible()
    await expect(awardBook.badge('初給油', false)).toBeVisible()
    await expect(awardBook.badge('初ツーリング', false)).toBeVisible()
    await expect(awardBook.bikeSectionHeading).toBeVisible()
    await expect(awardBook.bikeEmptyMessage).toBeVisible()
  })

  test('記録に応じて獲得したバッジと、次の目標が表示される', async ({
    authenticatedPage: page,
    authToken,
  }) => {
    const myUserBikeId = await registerTestBike(authToken, {
      nickname: 'コレクションテストバイク',
      totalMileage: 10000,
    })
    await registerTestFuelLog(authToken, myUserBikeId, {
      refueledAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
      mileage: 10000,
      previousMileage: 9800,
    })

    const awardBook = new AwardBookPage(page)
    await awardBook.goto()

    // 初給油・はじめての愛車 + 慣らし完了・五千キロ・一万キロ到達 = 5 / (29 + 6)
    await expect(awardBook.cover).toContainText(/集めたバッジ\s*5\s*／35/)
    await expect(awardBook.badge('はじめての愛車', true)).toBeVisible()
    await expect(awardBook.badge('二台目の愛車', false)).toBeVisible()
    await expect(awardBook.badge('初給油', true)).toBeVisible()
    await expect(awardBook.badge('給油の手習い', false)).toBeVisible()
    await expect(
      page.getByRole('heading', { name: 'コレクションテストバイク' })
    ).toBeVisible()
    await expect(awardBook.badge('一万キロ到達', true)).toBeVisible()
    await expect(awardBook.badge('三万キロの相棒', false)).toBeVisible()
    await expect(
      page.getByText(/あと\s*4回\s*で「給油の手習い」/)
    ).toBeVisible()
  })

  test('ホームの「次のバッジ」からバッジコレクションへ移動できる', async ({
    authenticatedPage: page,
    authToken,
  }) => {
    await registerTestBike(authToken, {
      nickname: '次のバッジテスト',
      totalMileage: 4200,
    })

    const home = new HomePage(page)
    await home.goto()

    const nextAwardCard = page.getByTestId('next-award-card')
    await expect(nextAwardCard).toContainText(/あと\s*800km\s*で「五千キロ」/)
    await nextAwardCard.getByRole('link', { name: /コレクション/ }).click()

    const awardBook = new AwardBookPage(page)
    await expect(page).toHaveURL(/\/app\/awards/)
    await expect(awardBook.heading).toBeVisible()
  })

  test('愛車の詳細に、その愛車のバッジが表示される', async ({
    authenticatedPage: page,
    authToken,
  }) => {
    const myUserBikeId = await registerTestBike(authToken, {
      nickname: '愛車のバッジテスト',
      totalMileage: 1200,
    })

    await page.goto(`/app/my-bike/${myUserBikeId}`)

    const section = page.getByTestId('bike-awards-section')
    await expect(section).toBeVisible()
    await expect(
      section.getByRole('img', { name: /^慣らし完了（.+・獲得済み）$/ })
    ).toBeVisible()
    await expect(
      section.getByRole('img', { name: /^五千キロ（.+・未獲得）$/ })
    ).toBeVisible()
  })
})
