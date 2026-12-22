/**
 * 管理APIへ Firebase IDトークンを送るヘッダー名
 *
 * @remarks
 * IAP は `Authorization` ヘッダーを IAP 自身の認証情報として処理する。
 */
export const ADMIN_ID_TOKEN_HEADER = 'X-Firebase-Id-Token'

/**
 * 管理APIの認証ヘッダーを作る
 */
export const buildAdminIdTokenHeader = (
  idToken: string
): Record<string, string> => ({ [ADMIN_ID_TOKEN_HEADER]: idToken })
