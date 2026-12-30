import { ImageResponse } from 'next/og'
import type { AwardShareImageFormat } from '@repo/shared-types'
import type { AwardShareCard } from '../services/AwardService'
import {
  AWARD_SHARE_IMAGE_SIZES,
  AwardShareImage,
  collectAwardShareTexts,
} from './AwardShareImage'
import { loadAwardShareFonts } from './awardShareFonts'

/**
 * バッジの共有画像（PNG）を描く
 *
 * @remarks
 * 画像は本人のバッジから毎回作り、本人にだけ返す（公開の URL は作らない）。
 * ブラウザに少しの間だけ持たせ、名前の出し入れを切り替えて戻ったときに作り直さずに済むようにする。
 *
 * @throws フォントを取得できなかったとき
 */
export async function renderAwardShareImage(
  card: AwardShareCard,
  format: AwardShareImageFormat
): Promise<ImageResponse> {
  const texts = collectAwardShareTexts(card)
  const fonts = await loadAwardShareFonts(texts.sans, texts.serif)
  return new ImageResponse(<AwardShareImage card={card} format={format} />, {
    ...AWARD_SHARE_IMAGE_SIZES[format],
    fonts,
    headers: {
      'Cache-Control': 'private, max-age=300',
    },
  })
}
