import { createHmac, timingSafeEqual } from 'crypto'

/** 署名の対象に含める用途。ほかの用途の署名とは一致しない */
const TOKEN_PURPOSE = 'maintenance-reminder-email:unsubscribe:v1'

const MIN_SECRET_LENGTH = 32

/**
 * メンテナンス通知メールを、ログインせずに止めるためのトークンを扱うサービス
 *
 * @remarks
 * トークンは `{ユーザーID}.{HMAC-SHA256の署名}`（それぞれ base64url）。
 * 有効期限はない。シークレットを変えると、発行済みのトークンはすべて無効になる。
 */
export class UnsubscribeTokenService {
  private readonly _secret: string

  /**
   * @param secret - `EMAIL_UNSUBSCRIBE_SECRET` の値（32文字以上）
   * @throws {Error} 未設定、または短すぎる場合
   */
  constructor(secret: string | undefined) {
    if (!secret || secret.length < MIN_SECRET_LENGTH) {
      throw new Error(
        `EMAIL_UNSUBSCRIBE_SECRET には${MIN_SECRET_LENGTH}文字以上の値を設定してください`
      )
    }
    this._secret = secret
  }

  issue(userId: string): string {
    const encodedUserId = Buffer.from(userId, 'utf8').toString('base64url')
    return `${encodedUserId}.${this._sign(userId).toString('base64url')}`
  }

  /**
   * @returns トークンのユーザーID。署名が正しくなければ null
   */
  verify(token: string): string | null {
    const [encodedUserId, encodedSignature, ...rest] = token.split('.')
    if (!encodedUserId || !encodedSignature || rest.length > 0) return null

    const userId = Buffer.from(encodedUserId, 'base64url').toString('utf8')
    const signature = Buffer.from(encodedSignature, 'base64url')
    const expected = this._sign(userId)
    if (signature.length !== expected.length) return null

    return timingSafeEqual(signature, expected) ? userId : null
  }

  private _sign(userId: string): Buffer {
    return createHmac('sha256', this._secret)
      .update(`${TOKEN_PURPOSE}:${userId}`)
      .digest()
  }
}
