/**
 * バッジ（スプロケットをかたどったメダル）の形
 *
 * @remarks
 * 画面のバッジ（`AwardBadge`）と共有画像のメダルで同じ形を使う。
 * どちらも 100×100 の viewBox の上に描く。
 */

/** スプロケットの歯の数 */
const SPROCKET_TEETH = 16
/** 歯先の半径 */
const SPROCKET_OUTER_RADIUS = 49
/** 歯元の半径 */
const SPROCKET_ROOT_RADIUS = 43

/**
 * バイクのスプロケット（歯車）の輪郭を作る
 *
 * @remarks
 * 1歯ぶんを「歯元 → 歯先の立ち上がり → 歯先 → 歯元へ下がる」の台形で刻み、
 * 中心 (50, 50) のまわりに並べる。
 */
function buildSprocketPath(): string {
  const pitch = (Math.PI * 2) / SPROCKET_TEETH
  const toPoint = (radius: number, angle: number) =>
    `${(50 + radius * Math.cos(angle)).toFixed(2)},${(50 + radius * Math.sin(angle)).toFixed(2)}`
  const points: string[] = []
  for (let i = 0; i < SPROCKET_TEETH; i++) {
    const start = i * pitch - Math.PI / 2
    points.push(toPoint(SPROCKET_ROOT_RADIUS, start))
    points.push(toPoint(SPROCKET_OUTER_RADIUS, start + pitch * 0.18))
    points.push(toPoint(SPROCKET_OUTER_RADIUS, start + pitch * 0.5))
    points.push(toPoint(SPROCKET_ROOT_RADIUS, start + pitch * 0.68))
  }
  return `M${points.join('L')}Z`
}

/** スプロケットの輪郭 */
export const SPROCKET_PATH = buildSprocketPath()

/** 金属の上辺に入る照り返し */
export const MEDAL_GLINT_PATH = 'M22 30 A34 34 0 0 1 44 14'

/**
 * 段階を示す粒の位置を求める（エナメルの下側に弧を描いて並べる）
 */
export function getTierDotPositions(
  totalTierCount: number
): { cx: number; cy: number }[] {
  const spread = (Math.PI * 0.5 * (totalTierCount - 1)) / 6
  return Array.from({ length: totalTierCount }, (_, index) => {
    const angle =
      Math.PI / 2 +
      spread / 2 -
      (totalTierCount === 1 ? 0 : (spread * index) / (totalTierCount - 1))
    return { cx: 50 + 25 * Math.cos(angle), cy: 50 + 25 * Math.sin(angle) }
  })
}
