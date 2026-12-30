import { expect, test } from '@playwright/test'
import { registerTestBike } from '../../helpers/bikeHelper'
import { registerTestFuelLog } from '../../helpers/fuelLogHelper'
import { dismissGuideTour } from '../../helpers/guideTourHelper'
import { AwardBookPage } from '../../pages/awardBookPage'
import { AwardUnlockModalPage } from '../../pages/awardUnlockModalPage'
import { HomePage } from '../../pages/homePage'
import { LoginPage } from '../../pages/loginPage'
import { ProfilePage } from '../../pages/profilePage'

/**
 * ゲストのバッジ E2E テスト
 *
 * @remarks
 * ゲストはバッジを獲得できない。
 */
test('ゲストは記録してもバッジを獲得せず、バッジの表示も出ない', async ({
  page,
}) => {
  const awardRequests: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('/api/v1/awards')) {
      awardRequests.push(request.url())
    }
  })

  const loginPage = new LoginPage(page)
  await loginPage.goto()
  const token = await loginPage.loginAsGuest()
  await dismissGuideTour(token)

  const myUserBikeId = await registerTestBike(token, {
    nickname: 'ゲストのバイク',
    totalMileage: 10000,
  })
  await registerTestFuelLog(token, myUserBikeId, {
    refueledAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    mileage: 10000,
    previousMileage: 9800,
  })

  await test.step('ホームに「次のバッジ」と獲得の演出が出ない', async () => {
    await new HomePage(page).goto()
    await expect(
      page.getByRole('button', { name: /^アクティブ車両: ゲストのバイク/ })
    ).toBeVisible()
    await expect(page.getByTestId('next-award-card')).toHaveCount(0)
    await expect(new AwardUnlockModalPage(page).modal).toHaveCount(0)
  })

  await test.step('愛車の詳細に「この愛車のバッジ」が出ない', async () => {
    await page.goto(`/app/my-bike/${myUserBikeId}`)
    await expect(
      page.getByRole('button', { name: /^アクティブ車両: ゲストのバイク/ })
    ).toBeVisible()
    await expect(page.getByTestId('bike-awards-section')).toHaveCount(0)
  })

  await test.step('プロフィールにバッジコレクションへのリンクが出ない', async () => {
    const profilePage = new ProfilePage(page)
    await profilePage.goto()
    await expect(profilePage.notificationSettingsLink).toBeVisible()
    await expect(
      page.getByRole('link', { name: /バッジコレクション/ })
    ).toHaveCount(0)
  })

  await test.step('バッジコレクションを直接開くと、本登録の案内だけが出る', async () => {
    const awardBook = new AwardBookPage(page)
    await awardBook.goto()
    await expect(awardBook.heading).toBeVisible()
    await expect(awardBook.guestMessage).toBeVisible()
    await expect(awardBook.riderSectionHeading).toHaveCount(0)
  })

  expect(awardRequests).toEqual([])
})
