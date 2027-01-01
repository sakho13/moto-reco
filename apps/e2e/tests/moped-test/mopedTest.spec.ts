import { expect, test } from '@playwright/test'
import { MopedTestPage } from '../../pages/mopedTestPage'

test.describe('原付免許試験の練習', () => {
  test('最後まで解答すると採点結果が表示される', async ({ page }) => {
    const mopedTestPage = new MopedTestPage(page)
    await mopedTestPage.goto()
    await expect(mopedTestPage.heading).toHaveText('原付免許試験の練習問題')

    for (let answered = 0; answered < 46; answered++) {
      await expect(mopedTestPage.progressBar).toHaveAttribute(
        'aria-valuenow',
        String(answered)
      )
      await mopedTestPage.correctButton.click()
    }

    await expect(mopedTestPage.retryButton).toBeVisible()
    await expect(
      mopedTestPage.quiz.getByText(/^(合格|不合格)$/).first()
    ).toBeVisible()
  })

  test('一覧で問題を開くと答えと解説が表示される', async ({ page }) => {
    const mopedTestPage = new MopedTestPage(page)
    await mopedTestPage.goto()

    const question = mopedTestPage.catalog
      .getByRole('group')
      .filter({ hasText: '走行中の速度を半分に落とせば、徐行したといえる。' })
    const answer = question.getByText('答え：✕ 誤り')
    await expect(answer).toBeHidden()

    await question.locator('summary').click()
    await expect(answer).toBeVisible()
  })

  test('JavaScript が動かなくても問題と解説が HTML に含まれる', async ({
    request,
  }) => {
    const html = await (await request.get('/moped-test')).text()

    expect(html).toContain('原付免許の学科試験の概要')
    expect(html).toContain('走行中の速度を半分に落とせば、徐行したといえる。')
    expect(html).toContain('徐行とは、すぐに停止できるような速度で進むこと')
  })
})
