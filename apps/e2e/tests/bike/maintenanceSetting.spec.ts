import { expect, test } from '../../fixtures/authenticatedPage'
import { registerTestBike } from '../../helpers/bikeHelper'
import { registerTestMaintenanceLog } from '../../helpers/maintenanceLogHelper'
import { MaintenanceLogListPage } from '../../pages/maintenanceLogListPage'
import { MaintenanceSettingPage } from '../../pages/maintenanceSettingPage'

/**
 * 点検間隔の設定 E2E テスト
 *
 * @remarks
 * メンテナンス項目の点検間隔・通知をマイバイクごとに変更し、既定に戻す。
 * エンジンオイルの既定は「3,000km / 6ヶ月」。
 */
test.describe('点検間隔の設定', () => {
  test('エンジンオイルの間隔を変更すると一覧に反映され、既定に戻せる', async ({
    authenticatedPage,
    authToken,
  }) => {
    const bikeId = await registerTestBike(authToken, {
      displacement: 400,
      totalMileage: 10000,
      nickname: 'テスト号',
    })

    const settingPage = new MaintenanceSettingPage(authenticatedPage)
    await settingPage.goto(bikeId)

    await expect(settingPage.heading).toBeVisible()
    const engineOilRow = settingPage.itemRow('エンジンオイル')
    await expect(engineOilRow).toContainText('3,000km / 6ヶ月')
    await expect(engineOilRow).not.toContainText('変更済み')

    // 既定値が表示され、未設定の項目には「既定に戻す」がない
    await settingPage.openItem('エンジンオイル')
    await expect(
      settingPage
        .editDialog('エンジンオイル')
        .getByText('既定は 3,000km か 6ヶ月')
    ).toBeVisible()
    await expect(settingPage.resetButton).toBeHidden()

    await settingPage.saveInterval('エンジンオイル', '5000', '12')
    await expect(engineOilRow).toContainText('5,000km / 12ヶ月')
    await expect(engineOilRow).toContainText('変更済み')

    // 既定に戻す
    await settingPage.openItem('エンジンオイル')
    await settingPage.resetButton.click()
    await expect(settingPage.editDialog('エンジンオイル')).toBeHidden()
    await expect(engineOilRow).toContainText('3,000km / 6ヶ月')
    await expect(engineOilRow).not.toContainText('変更済み')
  })

  test('通知をオフにすると「通知オフ」と表示される', async ({
    authenticatedPage,
    authToken,
  }) => {
    const bikeId = await registerTestBike(authToken, {
      displacement: 400,
      totalMileage: 10000,
      nickname: 'テスト号',
    })

    const settingPage = new MaintenanceSettingPage(authenticatedPage)
    await settingPage.goto(bikeId)

    await settingPage.openItem('エンジンオイル')
    await settingPage.notifyCheckbox.uncheck()
    await settingPage.saveButton.click()
    await expect(settingPage.editDialog('エンジンオイル')).toBeHidden()

    await expect(settingPage.itemRow('エンジンオイル')).toContainText(
      '通知オフ'
    )
  })

  test('整備記録があると一覧に次の点検が出て、シートの＋で次の距離が変わる', async ({
    authenticatedPage,
    authToken,
  }) => {
    const bikeId = await registerTestBike(authToken, {
      displacement: 400,
      totalMileage: 10000,
      nickname: 'テスト号',
    })
    await registerTestMaintenanceLog(authToken, bikeId, {
      performedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
      mileage: 8500,
    })

    const settingPage = new MaintenanceSettingPage(authenticatedPage)
    await settingPage.goto(bikeId)

    const engineOilRow = settingPage.itemRow('エンジンオイル')
    await expect(engineOilRow).toContainText('次は 11,500km')
    await expect(engineOilRow).toContainText('あと 1,500km')

    await settingPage.openItem('エンジンオイル')
    const dialog = settingPage.editDialog('エンジンオイル')
    await expect(dialog).toContainText('次は 11,500km、あと 1,500km')

    await settingPage.mileageStepUpButton.click()
    await settingPage.mileageStepUpButton.click()
    await expect(settingPage.mileageInput).toHaveValue('4000')
    await expect(dialog).toContainText('次は 12,500km、あと 2,500km')
  })

  test('範囲外の値を入力すると項目の下にエラーが表示され、保存されない', async ({
    authenticatedPage,
    authToken,
  }) => {
    const bikeId = await registerTestBike(authToken, {
      displacement: 400,
      totalMileage: 10000,
      nickname: 'テスト号',
    })

    const settingPage = new MaintenanceSettingPage(authenticatedPage)
    await settingPage.goto(bikeId)

    await settingPage.openItem('エンジンオイル')
    await settingPage.mileageInput.fill('50')
    await settingPage.saveButton.click()

    await expect(
      settingPage.editDialog('エンジンオイル').getByRole('alert')
    ).toContainText('100km以上')
    await expect(settingPage.editDialog('エンジンオイル')).toBeVisible()
  })

  test('メンテナンス履歴がないバイクでも、履歴画面から設定ページへ移動でき、戻るで履歴画面に戻る', async ({
    authenticatedPage,
    authToken,
  }) => {
    const bikeId = await registerTestBike(authToken, {
      displacement: 400,
      totalMileage: 10000,
      nickname: 'テスト号',
    })

    const logListPage = new MaintenanceLogListPage(authenticatedPage)
    await logListPage.goto(bikeId)

    await authenticatedPage
      .getByRole('button', { name: '点検間隔を設定' })
      .click()
    await expect(authenticatedPage).toHaveURL(
      new RegExp(`/app/my-bike/${bikeId}/maintenance-settings`)
    )
    const settingPage = new MaintenanceSettingPage(authenticatedPage)
    await expect(settingPage.heading).toBeVisible()

    await settingPage.backButton.click()
    await expect(authenticatedPage).toHaveURL(
      new RegExp(`/app/my-bike/${bikeId}/maintenance-logs$`)
    )
  })
})
