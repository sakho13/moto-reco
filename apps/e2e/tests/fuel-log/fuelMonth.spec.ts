import { expect, test } from '../../fixtures/authenticatedPage'
import { registerTestBike } from '../../helpers/bikeHelper'
import { registerTestFuelLog } from '../../helpers/fuelLogHelper'
import { FuelLogListPage } from '../../pages/fuelLogListPage'
import { FuelMonthPage } from '../../pages/fuelMonthPage'

/** 2025年の給油5回。7月は記録なし、6月は燃費を算出できる給油が1回だけ */
const FUEL_LOGS = [
  { day: '2025-05-10', mileage: 1000, amount: 5 },
  { day: '2025-06-10', mileage: 1200, amount: 5 }, // 40.0
  { day: '2025-08-05', mileage: 1500, amount: 5 }, // 60.0
  { day: '2025-08-15', mileage: 1750, amount: 5 }, // 50.0
  { day: '2025-08-25', mileage: 2300, amount: 10 }, // 55.0
]

test.describe('燃費 - 月ごとの表示', () => {
  test('最高・最低・平均・全体平均を見て、月を切り替えられる', async ({
    authenticatedPage: page,
    authToken,
  }) => {
    const bikeId = await registerTestBike(authToken, { nickname: '月の燃費' })
    let previousMileage = 800
    for (const { day, mileage, amount } of FUEL_LOGS) {
      await registerTestFuelLog(authToken, bikeId, {
        refueledAt: new Date(`${day}T12:00:00+09:00`).toISOString(),
        mileage,
        previousMileage,
        amount,
      })
      previousMileage = mileage
    }

    const fuelMonthPage = new FuelMonthPage(page)
    await fuelMonthPage.goto(bikeId)

    // 最後に給油した月が開く。平均は (300+250+550)km ÷ 20L
    await fuelMonthPage.expectMonth(2025, 8)
    await expect(fuelMonthPage.summary).toContainText('55.0km/L')
    await expect(fuelMonthPage.figure('8月の最高')).toContainText('60.0')
    await expect(fuelMonthPage.figure('8月の最高')).toContainText('8/5')
    await expect(fuelMonthPage.figure('8月の最低')).toContainText('50.0')
    await expect(fuelMonthPage.figure('全体平均')).toContainText('52.0')
    await expect(fuelMonthPage.ledger.getByRole('listitem')).toHaveCount(3)
    await expect(fuelMonthPage.fuelLogRow('8/5')).toContainText('最高')

    // 給油が無い月
    await fuelMonthPage.previousMonthButton.click()
    await expect(fuelMonthPage.summary).toContainText('7月は給油の記録なし')

    // グラフから月を選ぶ。燃費が1回分だけの月は最高・最低を出さない
    await fuelMonthPage.chartMonth(6).click()
    await fuelMonthPage.expectMonth(2025, 6)
    await expect(fuelMonthPage.summary).toContainText('いつもより低め')
    await expect(fuelMonthPage.figure('6月の最高')).toContainText('—')
    await expect(fuelMonthPage.figure('全体平均')).toContainText('52.0')

    // 初回給油だけの月は平均を出さず、それより前へは戻れない
    await fuelMonthPage.previousMonthButton.click()
    await expect(fuelMonthPage.summary).toContainText(
      '満タン給油を2回続けると平均を計算できます'
    )
    // 一覧には、記録開始時からの距離で求めた参考値を出す: 200km ÷ 5L
    await expect(fuelMonthPage.fuelLogRow('初回給油')).toContainText('40.0')
    await expect(fuelMonthPage.previousMonthButton).toBeDisabled()

    // 全期間の台帳へ移動して戻る
    await fuelMonthPage.allLink.click()
    const fuelLogListPage = new FuelLogListPage(page)
    await expect(
      fuelLogListPage.ledgerSection.getByRole('listitem')
    ).toHaveCount(5)
    await page.getByRole('link', { name: '月ごとに見る' }).click()
    await fuelMonthPage.expectMonth(2025, 5)
  })

  test('年と月を直接選んで、離れた月を表示できる', async ({
    authenticatedPage: page,
    authToken,
  }) => {
    const bikeId = await registerTestBike(authToken, { nickname: '年月の選択' })
    await registerTestFuelLog(authToken, bikeId, {
      refueledAt: new Date('2023-03-10T12:00:00+09:00').toISOString(),
      mileage: 1000,
      previousMileage: 800,
    })
    await registerTestFuelLog(authToken, bikeId, {
      refueledAt: new Date('2025-02-10T12:00:00+09:00').toISOString(),
      mileage: 1300,
      previousMileage: 1000,
    })

    const fuelMonthPage = new FuelMonthPage(page)
    await fuelMonthPage.goto(bikeId)
    await fuelMonthPage.expectMonth(2025, 2)

    // 年だけを変えると、同じ月のまま移動する
    await fuelMonthPage.yearSelect.selectOption('2024年')
    await fuelMonthPage.expectMonth(2024, 2)

    // 最初の記録より前になる場合は、最初の記録の月になる
    await fuelMonthPage.yearSelect.selectOption('2023年')
    await fuelMonthPage.expectMonth(2023, 3)
    await expect(fuelMonthPage.fuelLogRow('3/10')).toBeVisible()
    await expect(
      fuelMonthPage.monthSelect.getByRole('option', {
        name: '2月',
        exact: true,
      })
    ).toBeDisabled()

    await fuelMonthPage.monthSelect.selectOption('12月')
    await fuelMonthPage.expectMonth(2023, 12)
    await expect(fuelMonthPage.summary).toContainText('12月は給油の記録なし')
  })

  test('給油の編集ボタンから編集画面を開ける', async ({
    authenticatedPage: page,
    authToken,
  }) => {
    const bikeId = await registerTestBike(authToken, { nickname: '給油の編集' })
    await registerTestFuelLog(authToken, bikeId, {
      refueledAt: new Date('2025-08-05T12:00:00+09:00').toISOString(),
      mileage: 1500,
      previousMileage: 1200,
    })

    const fuelMonthPage = new FuelMonthPage(page)
    await fuelMonthPage.goto(bikeId)
    await fuelMonthPage.ledger
      .getByRole('button', { name: '8/5の給油を編集' })
      .click()

    await expect(
      page.getByRole('heading', { name: '給油履歴を編集' })
    ).toBeVisible()
  })

  test('給油履歴がない場合は空状態を表示する', async ({
    authenticatedPage: page,
    authToken,
  }) => {
    const bikeId = await registerTestBike(authToken, { nickname: '給油なし' })

    const fuelMonthPage = new FuelMonthPage(page)
    await fuelMonthPage.goto(bikeId)

    await expect(fuelMonthPage.emptyMessage).toBeVisible()
  })
})
