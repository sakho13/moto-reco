import { expect, test } from '../../fixtures/authenticatedPage'
import { registerTestBike } from '../../helpers/bikeHelper'
import {
  jstDateFromToday,
  registerTestInsurance,
  toDisplayDate,
} from '../../helpers/insuranceHelper'
import { InsurancePage } from '../../pages/insurancePage'
import { MyBikePage } from '../../pages/myBikePage'

const period = (startDate: string, endDate: string) =>
  `${toDisplayDate(startDate)} 〜 ${toDisplayDate(endDate)}`

/**
 * 保険（自賠責保険・任意保険）E2E テスト
 */
test.describe('保険', () => {
  test('登録がなければ、愛車画面に未登録と表示され、保険の画面へ移動できる', async ({
    authenticatedPage,
    authToken,
  }) => {
    const bikeId = await registerTestBike(authToken, { nickname: '保険号' })

    const myBikePage = new MyBikePage(authenticatedPage)
    await myBikePage.gotoBike(bikeId)
    const summary = authenticatedPage.getByTestId('insurance-summary-section')
    await expect(summary).toBeVisible()
    await expect(summary.getByText('未登録')).toHaveCount(2)
    await expect(myBikePage.recordLink('保険')).toBeVisible()

    await summary.getByRole('link', { name: '保険を見る' }).click()
    await expect(authenticatedPage).toHaveURL(
      new RegExp(`/app/my-bike/${bikeId}/insurances$`)
    )
    const insurancePage = new InsurancePage(authenticatedPage)
    await expect(insurancePage.heading).toBeVisible()
    await expect(
      insurancePage.section('自賠責保険').getByText('まだ登録がありません。')
    ).toBeVisible()
    await expect(
      insurancePage.section('任意保険').getByText('まだ登録がありません。')
    ).toBeVisible()
  })

  test('自賠責保険を登録すると一覧と愛車画面に表示され、編集・削除できる', async ({
    authenticatedPage,
    authToken,
  }) => {
    const bikeId = await registerTestBike(authToken, { nickname: '保険号' })
    const startDate = jstDateFromToday(-300)
    const endDate = jstDateFromToday(400)

    const insurancePage = new InsurancePage(authenticatedPage)
    await insurancePage.goto(bikeId)
    await insurancePage.createButton('自賠責保険').click()
    await expect(insurancePage.dialog).toBeVisible()
    // 補償内容は任意保険のときだけ入力できる
    await expect(insurancePage.coverageNoteInput).toHaveCount(0)
    await insurancePage.startDateInput.fill(startDate)
    await insurancePage.endDateInput.fill(endDate)
    await insurancePage.insurerNameInput.fill('テスト損保')
    await insurancePage.premiumInput.fill('8760')
    await insurancePage.submit(
      insurancePage.registerButton,
      '自賠責保険を登録しました'
    )

    const row = insurancePage.row('自賠責保険', period(startDate, endDate))
    await expect(row).toBeVisible()
    await expect(row.getByText('有効')).toBeVisible()
    await expect(row.getByText('テスト損保')).toBeVisible()
    await expect(row.getByText('8,760円')).toBeVisible()

    // 編集
    await insurancePage
      .editButton('自賠責保険', period(startDate, endDate))
      .click()
    await insurancePage.insurerNameInput.fill('新テスト損保')
    await insurancePage.submit(
      insurancePage.saveButton,
      '自賠責保険を更新しました'
    )
    await expect(row.getByText('新テスト損保')).toBeVisible()

    // 愛車画面の保険欄に満了日が出る
    const myBikePage = new MyBikePage(authenticatedPage)
    await myBikePage.gotoBike(bikeId)
    const summary = authenticatedPage.getByTestId('insurance-summary-section')
    await expect(
      summary.getByText(`${toDisplayDate(endDate)} 満了`)
    ).toBeVisible()

    // 削除
    await insurancePage.goto(bikeId)
    authenticatedPage.once('dialog', (dialog) => dialog.accept())
    await insurancePage
      .editButton('自賠責保険', period(startDate, endDate))
      .click()
    await insurancePage.deleteButton.click()
    await expect(
      authenticatedPage.getByText('自賠責保険を削除しました')
    ).toBeVisible()
    await expect(insurancePage.rows('自賠責保険')).toHaveCount(0)
  })

  test('満了日が近い契約は「更新を登録」から次の契約を登録でき、もとの契約は更新済みになる', async ({
    authenticatedPage,
    authToken,
  }) => {
    const bikeId = await registerTestBike(authToken, { nickname: '保険号' })
    const startDate = jstDateFromToday(-345)
    const endDate = jstDateFromToday(20)
    await registerTestInsurance(authToken, bikeId, {
      type: 'VOLUNTARY',
      startDate,
      endDate,
      insurerName: '任意損保',
      coverageNote: '対人・対物無制限',
    })

    const insurancePage = new InsurancePage(authenticatedPage)
    await insurancePage.goto(bikeId)
    const oldRow = insurancePage.row('任意保険', period(startDate, endDate))
    await expect(oldRow.getByText('満了まであと20日')).toBeVisible()

    await oldRow.getByRole('button', { name: '更新を登録' }).click()
    // 期間・保険会社・補償内容を引き継いだ状態で開く
    await expect(insurancePage.startDateInput).toHaveValue(endDate)
    await expect(insurancePage.insurerNameInput).toHaveValue('任意損保')
    await expect(insurancePage.coverageNoteInput).toHaveValue(
      '対人・対物無制限'
    )
    const nextEndDate = await insurancePage.endDateInput.inputValue()
    await insurancePage.submit(
      insurancePage.registerButton,
      '任意保険を登録しました'
    )

    await expect(insurancePage.rows('任意保険')).toHaveCount(2)
    await expect(insurancePage.rows('任意保険').first()).toContainText(
      period(endDate, nextEndDate)
    )
    await expect(oldRow.getByText('更新済み')).toBeVisible()
    await expect(
      oldRow.getByRole('button', { name: '更新を登録' })
    ).toHaveCount(0)
  })

  test('満了日を過ぎた契約は、満了からの日数が表示される', async ({
    authenticatedPage,
    authToken,
  }) => {
    const bikeId = await registerTestBike(authToken, { nickname: '保険号' })
    const startDate = jstDateFromToday(-370)
    const endDate = jstDateFromToday(-5)
    await registerTestInsurance(authToken, bikeId, {
      type: 'COMPULSORY',
      startDate,
      endDate,
    })

    const insurancePage = new InsurancePage(authenticatedPage)
    await insurancePage.goto(bikeId)

    await expect(
      insurancePage
        .row('自賠責保険', period(startDate, endDate))
        .getByText('満了から5日')
    ).toBeVisible()
  })

  test('満了日が開始日より前だと登録できない', async ({
    authenticatedPage,
    authToken,
  }) => {
    const bikeId = await registerTestBike(authToken, { nickname: '保険号' })

    const insurancePage = new InsurancePage(authenticatedPage)
    await insurancePage.goto(bikeId)
    await insurancePage.createButton('任意保険').click()
    await insurancePage.startDateInput.fill(jstDateFromToday(10))
    await insurancePage.endDateInput.fill(jstDateFromToday(0))
    await insurancePage.registerButton.click()

    await expect(
      insurancePage.dialog.getByText(
        '満了日は開始日以降の日付を入力してください'
      )
    ).toBeVisible()
    await expect(insurancePage.dialog).toBeVisible()
  })
})
