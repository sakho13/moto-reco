import type { Page } from '@playwright/test'
import { BASE_URL } from './env'

/** バッジの獲得演出（モーダル）の本文 */
const AWARD_UNLOCK_MODAL_TEST_ID = 'award-unlock-modal'

/** 演出のボタンを押すまで待つ時間 */
const CLICK_TIMEOUT_MS = 2_000

/** 演出を閉じ続ける上限（続けて出るバッジの数より十分大きくする） */
const MAX_DISMISS_COUNT = 30

/**
 * バッジの獲得演出が出たら自動で閉じるようにする
 *
 * @remarks
 * 記録の保存や愛車の登録でバッジを獲得すると、どの画面でも演出のモーダルが出る。
 * 演出そのものを確かめないテストの操作を妨げないよう、
 * 操作や確認の前に演出が出ていれば、続けて出る分もまとめて閉じる。
 */
export async function dismissAwardCelebrationAutomatically(
  page: Page
): Promise<void> {
  await page.addLocatorHandler(
    page.getByTestId(AWARD_UNLOCK_MODAL_TEST_ID),
    async (overlay) => {
      for (
        let count = 0;
        count < MAX_DISMISS_COUNT && (await overlay.isVisible());
        count++
      ) {
        // 使い方の案内が始まると演出は一時的に隠れるため、ボタンが消えても待ち続けない
        await overlay
          .getByRole('button', { name: /^(閉じる|次のバッジへ)$/ })
          .click({ timeout: CLICK_TIMEOUT_MS })
          .catch(() => {})
      }
    }
  )
}

/** `/api/v1/awards/unseen` のレスポンス（テストで使う項目のみ） */
type UnseenAwardsResponse = {
  data: {
    awards: { userAwardId: string; title: string }[]
  }
}

/**
 * API 経由で未確認のバッジの名前を取得する
 */
export async function fetchUnseenAwardTitles(token: string): Promise<string[]> {
  const res = await fetch(`${BASE_URL}/api/v1/awards/unseen`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(30_000),
  })
  if (!res.ok) {
    throw new Error(
      `未確認のバッジの取得失敗: ${res.status} ${await res.text()}`
    )
  }
  const json = (await res.json()) as UnseenAwardsResponse
  return json.data.awards.map((a) => a.title)
}

/**
 * API 経由で未確認のバッジをすべて確認済みにする
 *
 * @remarks
 * API で作った記録のバッジは、次に画面を開いたときに演出が出る。
 * 操作動画の録画など、演出を映したくないときに画面を開く前に呼ぶ。
 */
export async function markAllAwardsAsSeen(token: string): Promise<void> {
  const res = await fetch(`${BASE_URL}/api/v1/awards/unseen`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(30_000),
  })
  if (!res.ok) {
    throw new Error(
      `未確認のバッジの取得失敗: ${res.status} ${await res.text()}`
    )
  }
  const json = (await res.json()) as UnseenAwardsResponse
  const userAwardIds = json.data.awards.map((a) => a.userAwardId)
  if (userAwardIds.length === 0) return

  const seenRes = await fetch(`${BASE_URL}/api/v1/awards/seen`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ userAwardIds }),
    signal: AbortSignal.timeout(30_000),
  })
  if (!seenRes.ok) {
    throw new Error(
      `バッジの確認済み登録失敗: ${seenRes.status} ${await seenRes.text()}`
    )
  }
}
