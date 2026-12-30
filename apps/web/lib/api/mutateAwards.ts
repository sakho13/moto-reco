import { mutate } from 'swr'

/**
 * アワード（バッジ）の SWR キー（`/api/v1/awards` 系）をまとめて再検証する
 *
 * @remarks
 * 記録の保存後に呼ぶと、`AwardCelebrationProvider` が購読している未確認のバッジ
 * （`/api/v1/awards/unseen`）が取り直され、獲得していれば獲得の演出が出る。
 * ホームの「次のバッジ」・バッジコレクション・愛車カルテのバッジ（クエリ付きのキー）も前方一致で取り直す。
 */
export async function mutateAwards(): Promise<void> {
  await mutate(
    (key) => typeof key === 'string' && key.startsWith('/api/v1/awards'),
    undefined,
    { revalidate: true }
  ).catch(() => {})
}
