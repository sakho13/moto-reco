import { createHmac, timingSafeEqual } from 'crypto'

/**
 * ログインせずに止められるお知らせメールの種類
 *
 * @remarks
 * - maintenance: メンテナンス通知
 * - insurance: 保険の満了通知
 */
export type UnsubscribeKind = 'maintenance' | 'insurance'

/**
 * 署名の対象に含める用途。種類ごとに分け、ほかの種類のトークンでは止められないようにする
 *
 * @remarks
 * maintenance は種類を分ける前から使っている値のため変えないこと（発行済みのトークンが無効になる）。
 */
const TOKEN_PURPOSES: Record<UnsubscribeKind, string> = {
  maintenance: 'maintenance-reminder-email:unsubscribe:v1',
  insurance: 'insurance-reminder-email:unsubscribe:v1',
}

const MIN_SECRET_LENGTH = 32

/**
 * お知らせメールを、ログインせずに止めるためのトークンを扱うサービス
 *
 * @remarks
 * トークンは `{ユーザーID}.{HMAC-SHA256の署名}`（それぞれ base64url）。
 * 署名にはメールの種類を含めるため、トークンは発行した種類でしか検証を通らない。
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

  /**
   * @param kind - 止めるメールの種類。省略時はメンテナンス通知
   */
  issue(userId: string, kind: UnsubscribeKind = 'maintenance'): string {
    const encodedUserId = Buffer.from(userId, 'utf8').toString('base64url')
    return `${encodedUserId}.${this._sign(userId, kind).toString('base64url')}`
  }

  /**
   * @param kind - 止めるメールの種類。省略時はメンテナンス通知
   * @returns トークンのユーザーID。署名が正しくなければ（ほかの種類のトークンも）null
   */
  verify(token: string, kind: UnsubscribeKind = 'maintenance'): string | null {
    const [encodedUserId, encodedSignature, ...rest] = token.split('.')
    if (!encodedUserId || !encodedSignature || rest.length > 0) return null

    const userId = Buffer.from(encodedUserId, 'base64url').toString('utf8')
    const signature = Buffer.from(encodedSignature, 'base64url')
    const expected = this._sign(userId, kind)
    if (signature.length !== expected.length) return null

    return timingSafeEqual(signature, expected) ? userId : null
  }

  private _sign(userId: string, kind: UnsubscribeKind): Buffer {
    return createHmac('sha256', this._secret)
      .update(`${TOKEN_PURPOSES[kind]}:${userId}`)
      .digest()
  }
}
