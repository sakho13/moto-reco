import { expect, test } from '../../fixtures/authenticatedPage'
import { registerTestBike } from '../../helpers/bikeHelper'
import { registerTestMaintenanceLog } from '../../helpers/maintenanceLogHelper'
import { MyBikePage } from '../../pages/myBikePage'

/**
 * 1年点検（メンテナンス項目 PERIODIC_INSPECTION）の記録の案内 E2E テスト
 */
test.describe('1年点検の記録の案内', () => {
  test('記録がなければ愛車画面に案内が出て、1年点検を選んだ状態で整備記録の登録を開ける', async ({
    authenticatedPage,
    authToken,
  }) => {
    const bikeId = await registerTestBike(authToken, {
      displacement: 400,
      totalMileage: 10000,
      nickname: '点検号',
    })

    const myBikePage = new MyBikePage(authenticatedPage)
    await myBikePage.gotoBike(bikeId)
    const prompt = authenticatedPage.getByTestId('periodic-inspection-prompt')
    await expect(prompt).toContainText(
      '1年点検の記録がありません。前回の点検を記録すると、次回の時期をお知らせします。'
    )
    // 車検の年の24か月点検も1年点検に含むことを示す
    const promptKinds = prompt.getByRole('list', { name: '1年点検に含む点検' })
    await expect(promptKinds.getByRole('listitem')).toHaveText([
      '12か月点検毎年',
      '24か月点検車検の年',
    ])

    await prompt.getByRole('link', { name: '1年点検を記録する' }).click()
    await expect(authenticatedPage).toHaveURL(
      new RegExp(
        `/app/my-bike/${bikeId}/maintenance-logs\\?register=PERIODIC_INSPECTION$`
      )
    )
    const dialog = authenticatedPage.getByRole('dialog', {
      name: 'メンテナンス履歴を登録',
    })
    await expect(dialog).toBeVisible()
    await expect(
      dialog.getByRole('checkbox', { name: '1年点検' })
    ).toBeChecked()
    await expect(
      dialog.getByRole('list', { name: '1年点検に含む点検' })
    ).toContainText('24か月点検')

    // 閉じると URL から register が消える
    await dialog.getByRole('button', { name: '閉じる' }).click()
    await expect(authenticatedPage).toHaveURL(
      new RegExp(`/app/my-bike/${bikeId}/maintenance-logs$`)
    )
  })

  test('1年点検を記録すると、案内は出なくなる', async ({
    authenticatedPage,
    authToken,
  }) => {
    const bikeId = await registerTestBike(authToken, {
      displacement: 400,
      totalMileage: 10000,
      nickname: '点検号',
    })
    await registerTestMaintenanceLog(authToken, bikeId, {
      performedAt: new Date().toISOString(),
      mileage: 9000,
      maintenanceType: 'PERIODIC_INSPECTION',
    })

    const myBikePage = new MyBikePage(authenticatedPage)
    await myBikePage.gotoBike(bikeId)

    await expect(myBikePage.maintenanceScheduleSection).toBeVisible()
    await expect(
      authenticatedPage.getByTestId('periodic-inspection-prompt')
    ).toHaveCount(0)
    // 点検の予定の1年点検の行にも、含む点検の種類が出る
    await expect(
      myBikePage.maintenanceScheduleSection.getByRole('list', {
        name: '1年点検に含む点検',
      })
    ).toContainText('24か月点検')
  })
})
