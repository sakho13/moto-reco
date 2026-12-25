import { test as base, expect, type Page } from '@playwright/test'
import { createTestUserAndGetToken } from '../helpers/authHelper'
import { dismissAwardCelebrationAutomatically } from '../helpers/awardHelper'
import { createRandomEmail } from '../helpers/createRandomEmail'
import { BASE_URL } from '../helpers/env'
import { dismissGuideTour } from '../helpers/guideTourHelper'

const TEST_PASSWORD = 'password123'

type AuthenticatedFixtures = {
  /** Firebase Emulator でテストユーザーを作成し、ログイン済みのページを返すフィクスチャ */
  authenticatedPage: Page
  /** テストユーザーのメールアドレス */
  testUserEmail: string
  /** テストユーザーの Firebase ID トークン */
  authToken: string
  /** ログイン前に使い方の案内を閉じた状態にするか（既定: true。案内自体のテストでは false にする） */
  isGuideTourDismissed: boolean
  /** バッジの獲得演出が出たら自動で閉じるか（既定: true。演出自体のテストでは false にする） */
  isAwardCelebrationDismissed: boolean
}

/**
 * 認証済みページフィクスチャ
 *
 * @remarks
 * Firebase Auth Emulator でテストユーザーを作成し、
 * アプリへのユーザー登録を行い、UIログインフローで認証済みページを返す。
 * テストごとに独立したユーザーを作成するため、テスト間の干渉がない。
 */
export const test = base.extend<AuthenticatedFixtures>({
  isGuideTourDismissed: [true, { option: true }],
  isAwardCelebrationDismissed: [true, { option: true }],

  testUserEmail: async ({}, use) => {
    const email = createRandomEmail()
    await use(email)
  },

  authToken: async ({ testUserEmail }, use) => {
    const token = await createTestUserAndGetToken(testUserEmail, TEST_PASSWORD)
    await use(token)
  },

  authenticatedPage: async (
    {
      page,
      testUserEmail,
      authToken,
      isGuideTourDismissed,
      isAwardCelebrationDismissed,
    },
    use
  ) => {
    // 1. アプリにユーザーを登録
    const registerRes = await fetch(`${BASE_URL}/api/v1/user/auth/register`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: `E2Eテストユーザー` }),
      signal: AbortSignal.timeout(30_000),
    })
    if (!registerRes.ok) {
      throw new Error(
        `ユーザー登録失敗: ${registerRes.status} ${await registerRes.text()}`
      )
    }

    if (isGuideTourDismissed) {
      await dismissGuideTour(authToken)
    }

    if (isAwardCelebrationDismissed) {
      await dismissAwardCelebrationAutomatically(page)
    }

    // 2. UIログインフローで認証済みページを取得
    await page.goto('/app/login')
    await page.locator('#email').fill(testUserEmail)
    await page.locator('#password').fill(TEST_PASSWORD)
    await page.locator('button[type="submit"]').click()
    await expect(page).toHaveURL(/\/app\/home/, { timeout: 15_000 })

    await use(page)
  },
})

export { expect }
