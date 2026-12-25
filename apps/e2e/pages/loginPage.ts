import { type Locator, type Page } from '@playwright/test'
import { completeEmulatorGoogleSignIn } from '../helpers/googleEmulatorPopup'

/**
 * ログインページの Page Object Model
 *
 * @remarks
 * LoginCard.tsx のフォーム要素に対応。
 * - `#email`: メールアドレス入力欄
 * - `#password`: パスワード入力欄
 * - `button[type="submit"]`: ログインボタン
 * - `[role="alert"]`: ErrorMessage コンポーネント
 * - 「Googleでログイン」ボタン
 * - 「ゲストとして始める」ボタン
 */
export class LoginPage {
  readonly page: Page
  readonly emailInput: Locator
  readonly passwordInput: Locator
  readonly submitButton: Locator
  readonly errorMessage: Locator
  readonly googleLoginButton: Locator
  readonly googlePolicyNote: Locator
  readonly guestLoginButton: Locator

  constructor(page: Page) {
    this.page = page
    this.emailInput = page.locator('#email')
    this.passwordInput = page.locator('#password')
    this.submitButton = page.locator('button[type="submit"]')
    this.errorMessage = page.locator(
      '[role="alert"]:not(#__next-route-announcer__)'
    )
    this.googleLoginButton = page.getByRole('button', {
      name: 'Googleでログイン',
    })
    this.googlePolicyNote = page.getByText('Googleでログインすることで')
    this.guestLoginButton = page.getByRole('button', {
      name: 'ゲストとして始める',
    })
  }

  /** ログインページへ遷移する */
  async goto(): Promise<void> {
    await this.page.goto('/app/login')
  }

  /**
   * メールアドレスとパスワードでログインする
   *
   * @param email - メールアドレス
   * @param password - パスワード
   */
  async login(email: string, password: string): Promise<void> {
    await this.emailInput.fill(email)
    await this.passwordInput.fill(password)
    await this.submitButton.click()
  }

  /**
   * Auth Emulator のダミー画面で新規 Google アカウントを追加してログインする
   *
   * @param email - Google アカウントとして使うメールアドレス
   * @param displayName - Google アカウントの表示名
   */
  async loginWithGoogle(email: string, displayName: string): Promise<void> {
    const popupPromise = this.page.waitForEvent('popup')
    await this.googleLoginButton.click()
    await completeEmulatorGoogleSignIn(await popupPromise, email, displayName)
  }

  /**
   * ゲストとしてログインし、ホームページへのリダイレクトを待つ
   *
   * @returns ゲストの Firebase ID トークン（API操作用）
   */
  async loginAsGuest(): Promise<string> {
    const registerRequest = this.page.waitForRequest(
      '**/api/v1/user/auth/guest/register'
    )
    await this.guestLoginButton.click()
    const authorization = await (await registerRequest).headerValue(
      'authorization'
    )
    await this.waitForRedirectToHome()
    if (!authorization) {
      throw new Error('ゲスト登録のリクエストに ID トークンがありません')
    }
    return authorization.replace('Bearer ', '')
  }

  /** ホームページへのリダイレクトを待つ */
  async waitForRedirectToHome(): Promise<void> {
    await this.page.waitForURL(/\/app\/home/, { timeout: 15_000 })
  }
}
