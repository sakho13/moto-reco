/**
 * ログイン後に元の画面へ戻るログイン画面のパスを作る
 *
 * @param returnTo ログイン後に開くパス（クエリを含む）
 */
export function buildLoginPath(returnTo: string): string {
  return `/app/login?redirect=${encodeURIComponent(returnTo)}`
}
