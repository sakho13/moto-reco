import { expect, test } from '../../fixtures/authenticatedPage'
import {
  fetchUnseenAwardTitles,
  markAllAwardsAsSeen,
} from '../../helpers/awardHelper'
import { registerTestBike } from '../../helpers/bikeHelper'
import { AwardBookPage } from '../../pages/awardBookPage'
import { AwardShareSheetPage } from '../../pages/awardShareSheetPage'
import { AwardUnlockModalPage } from '../../pages/awardUnlockModalPage'
import { FuelLogRegisterSheetPage } from '../../pages/fuelLogRegisterSheetPage'
import { GuideTourPage } from '../../pages/guideTourPage'
import { HomePage } from '../../pages/homePage'

/**
 * バッジの獲得演出 E2E テスト
 *
 * @remarks
 * Issue #705。演出そのものを確かめるため、フィクスチャの自動クローズを切る。
 * ログイン時にホームで初回判定が済むため、ログイン後に作った記録のバッジは
 * 「バッジを獲得しました」で1つずつ表示される。
 */
test.describe('バッジの獲得演出', () => {
  test.use({ isAwardCelebrationDismissed: false })

  test('給油を初めて記録すると、その場で「初給油」のバッジを獲得する', async ({
    authenticatedPage: page,
    authToken,
  }) => {
    // 総走行距離が1,000km未満なら、愛車ごとのバッジは付かない。
    // 登録で付いた「はじめての愛車」は見たことにして、給油のバッジだけを確かめる
    const myUserBikeId = await registerTestBike(authToken, {
      nickname: 'バッジテストバイク',
      totalMileage: 500,
    })
    await markAllAwardsAsSeen(authToken)

    const sheet = new FuelLogRegisterSheetPage(page)
    await sheet.goto(myUserBikeId)
    await sheet.fillMainFields({ mileage: 650, amount: 5, totalPrice: 900 })
    await sheet.submit()

    const modal = new AwardUnlockModalPage(page)
    await expect(modal.singleTitle).toBeVisible({ timeout: 15_000 })
    await expect(modal.badge('初給油')).toBeVisible()
    await expect(modal.modal).toContainText('給油回数')
    // 次の段階までの残りと進み具合を見せる
    await expect(modal.nextTier).toContainText(
      '次は「給油の手習い」まで、あと4回'
    )
    await expect(
      modal.nextTier.getByRole('progressbar', {
        name: '次のバッジ「給油の手習い」までの進み具合',
      })
    ).toHaveAttribute('aria-valuenow', '20')

    await modal.closeButton.click()
    await expect(modal.modal).not.toBeVisible()
    // 閉じたバッジは確認済みになり、次に開いても演出は出ない
    await expect.poll(() => fetchUnseenAwardTitles(authToken)).toEqual([])
  })

  test('獲得したバッジは、その場で画像にして共有・保存できる', async ({
    authenticatedPage: page,
    authToken,
  }) => {
    const myUserBikeId = await registerTestBike(authToken, {
      nickname: 'バッジテストバイク',
      totalMileage: 500,
    })
    await markAllAwardsAsSeen(authToken)

    const sheet = new FuelLogRegisterSheetPage(page)
    await sheet.goto(myUserBikeId)
    await sheet.fillMainFields({ mileage: 650, amount: 5, totalPrice: 900 })
    await sheet.submit()

    const modal = new AwardUnlockModalPage(page)
    await expect(modal.badge('初給油')).toBeVisible({ timeout: 15_000 })
    await modal.shareButton.click()

    const share = new AwardShareSheetPage(page)
    await expect(share.title).toBeVisible()
    await expect(modal.modal).not.toBeVisible()
    // はじめは横長で、サーバーで描いた画像をそのまま見せる
    await expect(share.wideOption).toHaveAttribute('aria-checked', 'true')
    await expect(share.preview).toBeVisible({ timeout: 30_000 })
    expect(await share.previewSize()).toEqual({ width: 1200, height: 630 })
    // ライダーのバッジは、ライダーの名前だけを選べる
    await expect(share.riderSwitch).toBeChecked()
    await expect(share.bikeSwitch).toHaveCount(0)

    await share.tallOption.click()
    await expect(share.preview).toHaveAccessibleName(
      '共有する画像のプレビュー（縦長）',
      { timeout: 30_000 }
    )
    expect(await share.previewSize()).toEqual({ width: 1080, height: 1920 })

    const downloadPromise = page.waitForEvent('download')
    await share.saveButton.click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toBe('motoreco-badge-tall.png')

    // 共有のシートを閉じると、獲得の演出も見たことになる
    await share.closeButton.click()
    await expect(share.sheet).not.toBeVisible()
    await expect.poll(() => fetchUnseenAwardTitles(authToken)).toEqual([])
  })

  test('続けて獲得したバッジは「次のバッジへ」で順番に見せる', async ({
    authenticatedPage: page,
    authToken,
  }) => {
    // はじめての愛車と、5,000km で「慣らし完了」「五千キロ」の3つ
    await registerTestBike(authToken, {
      nickname: 'バッジテストバイク',
      totalMileage: 5000,
    })

    const home = new HomePage(page)
    await home.goto()

    // ライダーのバッジを先に、愛車ごとのバッジは段階の順に見せる
    const modal = new AwardUnlockModalPage(page)
    await expect(modal.badge('はじめての愛車')).toBeVisible({
      timeout: 15_000,
    })
    await expect(modal.modal).toContainText('愛車の登録')
    // 愛車の登録は、バイクの買い足しを勧めないよう次の段階を見せない
    await expect(modal.nextTier).not.toBeVisible()
    await modal.nextButton.click()

    await expect(modal.badge('慣らし完了')).toBeVisible()
    await expect(modal.modal).toContainText('バッジテストバイク')
    // すぐ上の「五千キロ」も続けて獲得するので、次の段階は見せない
    await expect(modal.nextTier).not.toBeVisible()
    await modal.nextButton.click()

    await expect(modal.badge('五千キロ')).toBeVisible()
    await expect(modal.nextTier).toContainText(
      '次は「一万キロ到達」まで、あと5,000km'
    )
    // 最後のバッジでは、スキップする演出が残っていない
    await expect(modal.skipButton).toHaveCount(0)
    await modal.closeButton.click()
    await expect(modal.modal).not.toBeVisible()
  })

  test('続けて獲得したバッジの演出は「残り◯個をスキップ」でまとめて終えられる', async ({
    authenticatedPage: page,
    authToken,
  }) => {
    // はじめての愛車・慣らし完了・五千キロの3つ
    await registerTestBike(authToken, {
      nickname: 'バッジテストバイク',
      totalMileage: 5000,
    })

    const home = new HomePage(page)
    await home.goto()

    const modal = new AwardUnlockModalPage(page)
    await expect(modal.badge('はじめての愛車')).toBeVisible({
      timeout: 15_000,
    })
    await expect(modal.skipButton).toHaveText('残り2個をスキップ')
    await modal.nextButton.click()
    await expect(modal.badge('慣らし完了')).toBeVisible()
    await expect(modal.skipButton).toHaveText('残り1個をスキップ')
    await modal.skipButton.click()
    await expect(modal.modal).not.toBeVisible()

    // スキップしたバッジも確認済みになり、開き直しても演出は出ない
    await expect.poll(() => fetchUnseenAwardTitles(authToken)).toEqual([])
    // 獲得したことはバッジコレクションに残る
    const awardBook = new AwardBookPage(page)
    await awardBook.goto()
    await expect(awardBook.badge('五千キロ', true)).toBeVisible()
    await expect(modal.modal).toHaveCount(0)
  })

  test('演出の「バッジコレクションを見る」でバッジコレクションへ移動する', async ({
    authenticatedPage: page,
    authToken,
  }) => {
    // 続くバッジが出ないよう、獲得するのを「はじめての愛車」だけにする
    await registerTestBike(authToken, {
      nickname: 'バッジテストバイク',
      totalMileage: 500,
    })

    const home = new HomePage(page)
    await home.goto()

    const modal = new AwardUnlockModalPage(page)
    await expect(modal.badge('はじめての愛車')).toBeVisible({
      timeout: 15_000,
    })
    await modal.bookLink.click()

    const awardBook = new AwardBookPage(page)
    await expect(page).toHaveURL(/\/app\/awards/)
    await expect(awardBook.heading).toBeVisible()
    await expect(modal.modal).not.toBeVisible()
  })

  test.describe('使い方の案内がまだのユーザー', () => {
    test.use({ isGuideTourDismissed: false })

    test('バッジの演出を先に見せ、閉じてから使い方の案内を始める', async ({
      authenticatedPage: page,
      authToken,
    }) => {
      await registerTestBike(authToken, {
        nickname: 'バッジテストバイク',
        totalMileage: 1000,
      })

      const home = new HomePage(page)
      await home.goto()

      const modal = new AwardUnlockModalPage(page)
      const guideTour = new GuideTourPage(page)
      const firstStep = guideTour.dialogTitled('給油は「記録」から')
      await expect(modal.badge('はじめての愛車')).toBeVisible({
        timeout: 15_000,
      })
      // 案内のデータが揃うのを待っても、演出の表示中は案内を始めない
      await page.waitForLoadState('networkidle')
      await expect(firstStep).toBeHidden()

      // 続くバッジを見せている間も案内は待たせる
      await modal.nextButton.click()
      await expect(modal.badge('慣らし完了')).toBeVisible()
      await expect(firstStep).toBeHidden()

      await modal.closeButton.click()
      await expect(modal.modal).not.toBeVisible()
      await expect(firstStep).toBeVisible()
    })
  })
})
