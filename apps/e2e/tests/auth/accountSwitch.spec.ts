import { expect, test } from '../../fixtures/authenticatedPage'
import { createTestUserAndGetToken } from '../../helpers/authHelper'
import { registerTestBike } from '../../helpers/bikeHelper'
import { createRandomEmail } from '../../helpers/createRandomEmail'
import { BASE_URL } from '../../helpers/env'
import { LoginPage } from '../../pages/loginPage'
import { ProfilePage } from '../../pages/profilePage'

const TEST_PASSWORD = 'password123'
const FIRST_BIKE_NICKNAME = 'アカウントAの愛車'

/**
 * アカウントの切り替え E2E テスト
 *
 * @remarks
 * 画面の取得結果（SWR のキャッシュ）はユーザーを含まないキーで持っているため、
 * 同じタブでログアウトして別のアカウントでログインしたときに、前のアカウントのデータが
 * 一瞬でも出ないことを確かめる。ページを読み込み直すとキャッシュが消えてしまうため、
 * ログアウトからログインまでは画面の操作だけで遷移する。
 */
test.describe('アカウントの切り替え', () => {
  test('ログアウトして別のアカウントでログインしても、前のアカウントの愛車やバッジは表示されない', async ({
    authenticatedPage: page,
    authToken,
  }) => {
    await registerTestBike(authToken, {
      nickname: FIRST_BIKE_NICKNAME,
      totalMileage: 10000,
    })
    await page.reload()
    // 前のアカウントのデータをキャッシュに載せる
    await expect(
      page.getByRole('button', { name: /アクティブ車両: アカウントAの愛車/ })
    ).toBeVisible()
    await expect(page.getByRole('link', { name: /コレクション/ })).toHaveText(
      /4\s*\/\s*35/
    )

    const secondEmail = createRandomEmail()
    const secondToken = await createTestUserAndGetToken(
      secondEmail,
      TEST_PASSWORD
    )
    const registerRes = await fetch(`${BASE_URL}/api/v1/user/auth/register`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secondToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: 'E2Eテストユーザー2' }),
      signal: AbortSignal.timeout(30_000),
    })
    if (!registerRes.ok) {
      throw new Error(`ユーザー登録失敗: ${registerRes.status}`)
    }

    await page.getByRole('button', { name: '設定' }).click()
    await page.waitForURL(/\/app\/profile/, { timeout: 15_000 })
    await new ProfilePage(page).logout()

    // ここから先で前のアカウントの愛車名が一度でも描画されたら記録する
    await page.evaluate((nickname) => {
      const target = window as Window & { __staleUserDataShown?: boolean }
      target.__staleUserDataShown = false
      new MutationObserver(() => {
        if ((document.body.textContent ?? '').includes(nickname)) {
          target.__staleUserDataShown = true
        }
      }).observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
      })
    }, FIRST_BIKE_NICKNAME)

    const loginPage = new LoginPage(page)
    await loginPage.login(secondEmail, TEST_PASSWORD)
    await loginPage.waitForRedirectToHome()

    await expect(page.getByRole('link', { name: /コレクション/ })).toHaveText(
      /0\s*\/\s*29/
    )
    await expect(page.getByText(FIRST_BIKE_NICKNAME)).toHaveCount(0)
    const isStaleUserDataShown = await page.evaluate(
      () =>
        (window as Window & { __staleUserDataShown?: boolean })
          .__staleUserDataShown
    )
    expect(isStaleUserDataShown).toBe(false)
  })
})
