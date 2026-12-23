/**
 * 未指定と型違いでエラーメッセージを出し分ける、Zodの `error` パラメータを作る
 *
 * @param required - 値が未指定（`undefined`）のときのメッセージ
 * @param invalid - 値の型や選択肢が正しくないときのメッセージ。省略時はZodの既定のメッセージ
 *
 * @remarks
 * `z.coerce.date()` は未指定でも `Invalid Date` に変換してから検証するため、
 * 未指定を区別できない。`z.coerce` のスキーマには使わず `error` に文字列を渡すこと。
 */
export const requiredError =
  (required: string, invalid?: string) =>
  (issue: { input?: unknown }): string | undefined =>
    issue.input === undefined ? required : invalid
