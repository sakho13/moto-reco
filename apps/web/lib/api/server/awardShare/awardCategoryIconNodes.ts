import type { AwardCategory } from '@repo/shared-types'

/** アイコンを形作る要素1つ分（24×24 の座標） */
export type AwardIconNode =
  | { type: 'path'; d: string }
  | { type: 'circle'; cx: number; cy: number; r: number }

/**
 * 指標ごとのアイコンの形
 *
 * @remarks
 * 画面のバッジ（`AwardBadge`）が使う lucide-react のアイコンと同じ形
 * （Fuel・Flag・MapPin・Route・Motorbike・Gauge）。
 * 共有画像の描画（Satori）は React コンポーネントのアイコンをそのまま描けないため、形を写して持つ。
 */
export const AWARD_CATEGORY_ICON_NODES: Readonly<
  Record<AwardCategory, readonly AwardIconNode[]>
> = {
  FUEL_COUNT: [
    {
      type: 'path',
      d: 'M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 4 0v-6.998a2 2 0 0 0-.59-1.42L18 5',
    },
    { type: 'path', d: 'M14 21V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v16' },
    { type: 'path', d: 'M2 21h13' },
    { type: 'path', d: 'M3 9h11' },
  ],
  TOURING_COUNT: [
    {
      type: 'path',
      d: 'M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528',
    },
  ],
  TOURING_SPOT: [
    {
      type: 'path',
      d: 'M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0',
    },
    { type: 'circle', cx: 12, cy: 10, r: 3 },
  ],
  TOURING_DISTANCE: [
    { type: 'circle', cx: 6, cy: 19, r: 3 },
    { type: 'path', d: 'M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15' },
    { type: 'circle', cx: 18, cy: 5, r: 3 },
  ],
  BIKE_COUNT: [
    { type: 'path', d: 'm18 14-1-3' },
    { type: 'path', d: 'm3 9 6 2a2 2 0 0 1 2-2h2a2 2 0 0 1 1.99 1.81' },
    {
      type: 'path',
      d: 'M8 17h3a1 1 0 0 0 1-1 6 6 0 0 1 6-6 1 1 0 0 0 1-1v-.75A5 5 0 0 0 17 5',
    },
    { type: 'circle', cx: 19, cy: 17, r: 3 },
    { type: 'circle', cx: 5, cy: 17, r: 3 },
  ],
  BIKE_ODOMETER: [
    { type: 'path', d: 'm12 14 4-4' },
    { type: 'path', d: 'M3.34 19a10 10 0 1 1 17.32 0' },
  ],
}
