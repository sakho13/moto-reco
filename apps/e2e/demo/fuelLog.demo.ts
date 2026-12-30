import { markAllAwardsAsSeen } from '../helpers/awardHelper'
import { registerTestBike } from '../helpers/bikeHelper'
import { registerTestFuelLog } from '../helpers/fuelLogHelper'
import { AwardUnlockModalPage } from '../pages/awardUnlockModalPage'
import { FuelLogRegisterSheetPage } from '../pages/fuelLogRegisterSheetPage'
import { expect, test } from './demoFixtures'
import { recordScene } from './recording'
import { pause, prepareStage, tapKeypad } from './stage'

/** 今日から数えて `days` 日前の `hour` 時の日時 */
const daysAgo = (days: number, hour: number): string => {
  const date = new Date()
  date.setDate(date.getDate() - days)
  date.setHours(hour, 20, 0, 0)
  return date.toISOString()
}

/**
 * 125cc のバイクと、これまでの給油4回分を作る
 *
 * @remarks
 * 録画で付ける給油が5回目になり、バッジ「給油の手習い」を獲得する。
 */
async function registerFuelHistory(authToken: string): Promise<void> {
  const bikeId = await registerTestBike(authToken, {
    nickname: '相棒',
    displacement: 125,
    totalMileage: 12750,
  })
  const history = [
    {
      days: 38,
      hour: 7,
      mileage: 11950,
      previous: 11690,
      amount: 4.6,
      price: 801,
    },
    {
      days: 27,
      hour: 8,
      mileage: 12215,
      previous: 11950,
      amount: 4.8,
      price: 830,
    },
    {
      days: 16,
      hour: 18,
      mileage: 12482,
      previous: 12215,
      amount: 4.7,
      price: 818,
    },
    {
      days: 6,
      hour: 9,
      mileage: 12750,
      previous: 12482,
      amount: 4.9,
      price: 853,
    },
  ]
  for (const log of history) {
    await registerTestFuelLog(authToken, bikeId, {
      refueledAt: daysAgo(log.days, log.hour),
      mileage: log.mileage,
      previousMileage: log.previous,
      amount: log.amount,
      totalPrice: log.price,
    })
  }
}

test('給油の記録', async ({ demoPage: page, authToken }, testInfo) => {
  await registerFuelHistory(authToken)
  // これまでの記録で付いたバッジの演出は映さない
  await markAllAwardsAsSeen(authToken)
  const sheet = new FuelLogRegisterSheetPage(page)
  const awardModal = new AwardUnlockModalPage(page)
  const recordButton = page
    .getByRole('navigation', { name: 'モバイルナビゲーション' })
    .getByRole('button', { name: '記録' })
  const keypad = page.getByRole('group', { name: '数値入力テンキー' })
  const tapAdvance = (label: string) =>
    keypad.getByRole('button', { name: label, exact: true }).tap()

  await prepareStage(page)
  await page.goto('/app/home')
  await expect(page.getByText('相棒').first()).toBeVisible({
    timeout: 30_000,
  })
  await pause(page, 1500)

  await recordScene(page, testInfo, 'fuel-log', async (controls) => {
    await pause(page, 1400)
    await recordButton.tap()
    await expect(sheet.sheet).toBeVisible()
    await pause(page, 900)

    await tapKeypad(keypad, '13010')
    await pause(page, 300)
    await tapAdvance('次へ')
    await pause(page, 400)
    await tapKeypad(keypad, '4.6')
    await pause(page, 300)
    await tapAdvance('次へ')
    await pause(page, 400)
    await tapKeypad(keypad, '805')
    await expect(sheet.liveGauge).toContainText('56.5')
    await pause(page, 900)
    await controls.capturePoster()
    await pause(page, 700)

    await tapAdvance('記録')
    // バッジの獲得演出の表示中はトーストを隠す（`sonner-custom.css`）。
    // 演出がすぐに出るとトーストは一度も見えないため、トーストではなく記入票が閉じるのを待つ
    await expect(sheet.sheet).toBeHidden({ timeout: 10_000 })

    // 5回目の給油で獲得したバッジの演出を、次の段階の棒が伸びきるまで見せる
    await expect(awardModal.badge('給油の手習い')).toBeVisible({
      timeout: 15_000,
    })
    await expect(awardModal.nextTier).toBeVisible()
    await pause(page, 3600)
    await awardModal.closeButton.tap()
    await expect(awardModal.modal).toBeHidden()
    await pause(page, 1400)
  })
})
