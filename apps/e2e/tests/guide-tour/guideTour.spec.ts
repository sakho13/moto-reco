import { expect, test } from '../../fixtures/authenticatedPage'
import { registerTestBike } from '../../helpers/bikeHelper'
import { BASE_URL } from '../../helpers/env'
import { registerTestFuelLog } from '../../helpers/fuelLogHelper'
import { registerTestTouring } from '../../helpers/touringHelper'
import { FuelLogRegisterSheetPage } from '../../pages/fuelLogRegisterSheetPage'
import { GuideTourPage } from '../../pages/guideTourPage'
import { HomePage } from '../../pages/homePage'

async function fetchGuideTourDismissedAt(
  token: string
): Promise<string | null> {
  const res = await fetch(`${BASE_URL}/api/v1/user/guide-tour`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(30_000),
  })
  const json = (await res.json()) as {
    data: { dismissedAt: string | null }
  }
  return json.data.dismissedAt
}

test.describe('使い方の案内(#704)', () => {
  test.describe('案内を閉じていないユーザー', () => {
    test.use({ isGuideTourDismissed: false })

    test('バイクが未登録ならバイク登録を案内し、登録後は給油のステップから再開する', async ({
      authenticatedPage: page,
      authToken,
    }) => {
      const guideTour = new GuideTourPage(page)
      await expect(guideTour.dialogTitled('まずは愛車を登録')).toBeVisible()

      await page.getByRole('button', { name: 'バイクを登録' }).click()
      await expect(page).toHaveURL(/\/app\/bike\/register/)
      await expect(guideTour.dialog).toBeHidden()

      await registerTestBike(authToken, { nickname: '案内テスト号' })
      await new HomePage(page).goto()

      await expect(guideTour.dialogTitled('給油は「記録」から')).toBeVisible()
      await expect(guideTour.progressText).toHaveText('1 / 3')
      expect(await fetchGuideTourDismissedAt(authToken)).toBeNull()
    })

    test('最後まで進めると完了になり、閉じた日時が保存される', async ({
      authenticatedPage: page,
      authToken,
    }) => {
      await registerTestBike(authToken, { nickname: '案内テスト号' })
      await new HomePage(page).goto()

      const guideTour = new GuideTourPage(page)
      await expect(guideTour.dialogTitled('給油は「記録」から')).toBeVisible()
      await guideTour.nextButton.click()
      await expect(guideTour.dialogTitled('ツーリングを記録')).toBeVisible()
      await guideTour.nextButton.click()
      await expect(guideTour.dialogTitled('整備を記録')).toBeVisible()
      await expect(guideTour.skipButton).toBeHidden()

      const dismissed = page.waitForResponse((res) =>
        res.url().includes('/api/v1/user/guide-tour/dismiss')
      )
      await guideTour.doneButton.click()
      await dismissed

      await expect(guideTour.dialog).toBeHidden()
      expect(await fetchGuideTourDismissedAt(authToken)).not.toBeNull()
    })

    test('スキップすると、再読み込みしても案内が出ない', async ({
      authenticatedPage: page,
      authToken,
    }) => {
      await registerTestBike(authToken, { nickname: '案内テスト号' })
      const homePage = new HomePage(page)
      await homePage.goto()

      const guideTour = new GuideTourPage(page)
      await expect(guideTour.dialogTitled('給油は「記録」から')).toBeVisible()
      await guideTour.skip()
      await expect(guideTour.dialog).toBeHidden()

      await page.reload()
      await expect(homePage.touringButton).toBeVisible()
      await expect(guideTour.dialog).toBeHidden()
      expect(await fetchGuideTourDismissedAt(authToken)).not.toBeNull()
    })

    test('使ったことのある機能のステップは飛ばす', async ({
      authenticatedPage: page,
      authToken,
    }) => {
      const myUserBikeId = await registerTestBike(authToken, {
        nickname: '案内テスト号',
      })
      await registerTestFuelLog(authToken, myUserBikeId, {
        refueledAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
        mileage: 10000,
        previousMileage: 9800,
        amount: 10,
        totalPrice: 1700,
      })
      await new HomePage(page).goto()

      const guideTour = new GuideTourPage(page)
      await expect(guideTour.dialogTitled('ツーリングを記録')).toBeVisible()
      await expect(guideTour.progressText).toHaveText('1 / 2')
    })

    test('案内の途中で画面幅を変えると、新しい画面の操作先を指し直す', async ({
      authenticatedPage: page,
      authToken,
    }) => {
      await registerTestBike(authToken, { nickname: '案内テスト号' })
      await new HomePage(page).goto()

      const guideTour = new GuideTourPage(page)
      await expect(guideTour.dialogTitled('給油は「記録」から')).toBeVisible()
      await expect(guideTour.progressText).toHaveText('1 / 3')
      await expect(
        guideTour.highlightedTarget('record-button-sidebar')
      ).toBeVisible()

      await page.setViewportSize({ width: 390, height: 844 })

      await expect(guideTour.dialogTitled('給油は「記録」から')).toBeVisible()
      await expect(guideTour.progressText).toHaveText('1 / 5')
      await expect(
        guideTour.highlightedTarget('record-button-nav')
      ).toBeVisible()
      expect(await fetchGuideTourDismissedAt(authToken)).toBeNull()
    })

    test.describe('モバイル幅', () => {
      test.use({ viewport: { width: 390, height: 844 } })

      test('整備の案内は、愛車ページから整備記録ページへ移って指し示す', async ({
        authenticatedPage: page,
        authToken,
      }) => {
        const myUserBikeId = await registerTestBike(authToken, {
          nickname: '案内テスト号',
        })
        await registerTestFuelLog(authToken, myUserBikeId, {
          refueledAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
          mileage: 10000,
          previousMileage: 9800,
          amount: 10,
          totalPrice: 1700,
        })
        await registerTestTouring(authToken, myUserBikeId, {
          title: '案内テストのツーリング',
          startDate: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
          endDate: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
        })
        await new HomePage(page).goto()

        const guideTour = new GuideTourPage(page)
        await expect(
          guideTour.dialogTitled('整備は「愛車」から記録')
        ).toBeVisible()
        await guideTour.nextButton.click()

        await expect(page).toHaveURL(`/app/my-bike/${myUserBikeId}`)
        await expect(
          guideTour.dialogTitled('「メンテナンス」を開く')
        ).toBeVisible()
        await guideTour.nextButton.click()

        await expect(page).toHaveURL(
          `/app/my-bike/${myUserBikeId}/maintenance-logs`
        )
        await expect(guideTour.dialogTitled('整備を記録')).toBeVisible()
        await guideTour.doneButton.click()
        await expect(guideTour.dialog).toBeHidden()
      })

      test('愛車ページの案内中にタブレット幅へ変えても、同じ箇所から続く', async ({
        authenticatedPage: page,
        authToken,
      }) => {
        const myUserBikeId = await registerTestBike(authToken, {
          nickname: '案内テスト号',
        })
        await new HomePage(page).goto()

        const guideTour = new GuideTourPage(page)
        await expect(guideTour.dialogTitled('給油は「記録」から')).toBeVisible()
        await guideTour.nextButton.click()
        await guideTour.nextButton.click()
        await expect(
          guideTour.dialogTitled('整備は「愛車」から記録')
        ).toBeVisible()
        await guideTour.nextButton.click()
        await expect(page).toHaveURL(`/app/my-bike/${myUserBikeId}`)
        await expect(
          guideTour.dialogTitled('「メンテナンス」を開く')
        ).toBeVisible()

        await page.setViewportSize({ width: 800, height: 1000 })

        await expect(
          guideTour.dialogTitled('「メンテナンス」を開く')
        ).toBeVisible()
        await expect(guideTour.progressText).toHaveText('4 / 5')
        await expect(
          guideTour.highlightedTarget('bike-maintenance-link')
        ).toBeVisible()

        await guideTour.nextButton.click()
        await expect(page).toHaveURL(
          `/app/my-bike/${myUserBikeId}/maintenance-logs`
        )
        await expect(guideTour.dialogTitled('整備を記録')).toBeVisible()
        await expect(guideTour.progressText).toHaveText('5 / 5')
      })

      test('案内の途中でブラウザの「戻る」を押すと案内を閉じ、再読み込みするとまた出る', async ({
        authenticatedPage: page,
        authToken,
      }) => {
        const myUserBikeId = await registerTestBike(authToken, {
          nickname: '案内テスト号',
        })
        await new HomePage(page).goto()

        const guideTour = new GuideTourPage(page)
        await expect(guideTour.dialogTitled('給油は「記録」から')).toBeVisible()
        await guideTour.nextButton.click()
        await guideTour.nextButton.click()
        await expect(
          guideTour.dialogTitled('整備は「愛車」から記録')
        ).toBeVisible()
        await guideTour.nextButton.click()
        await expect(page).toHaveURL(`/app/my-bike/${myUserBikeId}`)
        await expect(
          guideTour.dialogTitled('「メンテナンス」を開く')
        ).toBeVisible()

        await page.goBack()
        await expect(page).toHaveURL(/\/app\/home/)
        await expect(new HomePage(page).touringButton).toBeVisible()
        await expect(guideTour.dialog).toBeHidden()
        expect(await fetchGuideTourDismissedAt(authToken)).toBeNull()

        await page.reload()
        await expect(guideTour.dialogTitled('給油は「記録」から')).toBeVisible()
      })
    })
  })

  test.describe('案内を閉じたユーザー', () => {
    test('給油を記録すると、「記録」ボタンの未使用の印が消える', async ({
      authenticatedPage: page,
      authToken,
    }) => {
      await registerTestBike(authToken, {
        nickname: '案内テスト号',
        totalMileage: 10000,
      })
      const homePage = new HomePage(page)
      await homePage.goto()
      await expect(homePage.fuelButton).toBeVisible()

      const guideTour = new GuideTourPage(page)
      const recordBadge = guideTour.unusedBadgeOf('record-button-sidebar')
      await expect(recordBadge).toBeVisible()
      await expect(guideTour.unusedBadgeOf('start-touring')).toBeVisible()
      await expect(guideTour.unusedBadgeOf('write-maintenance')).toBeVisible()

      await homePage.recordNavButton.click()
      const sheet = new FuelLogRegisterSheetPage(page)
      await sheet.sheet.waitFor({ state: 'visible' })
      await sheet.fillMainFields({
        mileage: 10200,
        amount: 10,
        totalPrice: 1700,
      })
      await sheet.submit()
      await expect(page.getByText('給油を記録しました')).toBeVisible({
        timeout: 10_000,
      })

      await expect(recordBadge).toBeHidden()
      await expect(guideTour.unusedBadgeOf('start-touring')).toBeVisible()
    })

    test('プロフィールの「使い方の案内を見る」から、もう一度流せる', async ({
      authenticatedPage: page,
      authToken,
    }) => {
      await registerTestBike(authToken, { nickname: '案内テスト号' })
      await page.goto('/app/profile')

      await page.getByRole('button', { name: '使い方の案内を見る' }).click()
      await expect(page).toHaveURL(/\/app\/home/)

      const guideTour = new GuideTourPage(page)
      await expect(guideTour.dialogTitled('給油は「記録」から')).toBeVisible()
      await expect(guideTour.progressText).toHaveText('1 / 3')
    })
  })
})
