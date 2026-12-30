/**
 * ログイン中のユーザーが入れ替わり、前のユーザーのキャッシュを捨てるべきかを判定する
 *
 * @param previousUid - 直前に通知されたユーザーの uid。未ログインは `null`、まだ一度も通知がないときは `undefined`
 * @param nextUid - 新しく通知されたユーザーの uid。未ログインは `null`
 * @returns ログアウト・別アカウントへのログインなどで uid が変わったとき true
 *
 * @remarks
 * - 最初の通知（ページを開いたときの認証状態の復元）では、捨てるキャッシュがないため false
 * - ID トークンの更新や、ゲストのアカウント連携では uid が変わらないため false
 */
export function shouldResetUserCache(
  previousUid: string | null | undefined,
  nextUid: string | null
): boolean {
  if (previousUid === undefined) return false
  return previousUid !== nextUid
}
