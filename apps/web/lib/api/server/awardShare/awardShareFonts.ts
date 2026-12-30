/**
 * バッジの共有画像に使うフォント
 *
 * @remarks
 * 日本語のフォントは1書体で数MBあり同梱すると重いため、Google Fonts から
 * 画像に出す文字だけを含むフォント（`text=` で絞ったもの）を取り寄せる。
 * 画像の描画（Satori）は woff2 を読めないため、ttf で返る形で取得する。
 */

/** 共有画像で使う書体 */
export const AWARD_SHARE_FONT_FAMILIES = {
  /** 本文（ゴシック） */
  sans: 'Noto Sans JP',
  /** バッジの名前・ロゴ（明朝） */
  serif: 'Noto Serif JP',
} as const

/** ImageResponse の fonts に渡す1書体分 */
export type AwardShareFont = {
  name: string
  data: ArrayBuffer
  weight: 500 | 700 | 900
  style: 'normal'
}

/** 1回の取得で待つ時間 */
const FONT_FETCH_TIMEOUT_MS = 8_000

/**
 * 1書体・1ウェイト分のフォントを、使う文字だけに絞って取得する
 *
 * @throws 取得できなかったとき
 */
async function fetchGoogleFont(
  family: string,
  weight: AwardShareFont['weight'],
  text: string
): Promise<AwardShareFont> {
  const params = new URLSearchParams({
    family: `${family}:wght@${weight}`,
    text,
  })
  const cssResponse = await fetch(
    `https://fonts.googleapis.com/css2?${params.toString()}`,
    { signal: AbortSignal.timeout(FONT_FETCH_TIMEOUT_MS) }
  )
  if (!cssResponse.ok) {
    throw new Error(
      `フォントの CSS を取得できませんでした: ${cssResponse.status}`
    )
  }
  const css = await cssResponse.text()
  const url = css.match(
    /src:\s*url\(([^)]+)\)\s*format\('(?:opentype|truetype)'\)/
  )?.[1]
  if (!url) {
    throw new Error('フォントの CSS に ttf / otf の URL がありません')
  }
  const fontResponse = await fetch(url, {
    signal: AbortSignal.timeout(FONT_FETCH_TIMEOUT_MS),
  })
  if (!fontResponse.ok) {
    throw new Error(`フォントを取得できませんでした: ${fontResponse.status}`)
  }
  return {
    name: family,
    data: await fontResponse.arrayBuffer(),
    weight,
    style: 'normal',
  }
}

/** 文字列から重複を除いた文字の並びを作る（取得するフォントを小さくするため） */
function uniqueCharacters(text: string): string {
  return [...new Set([...text])].join('')
}

/**
 * 共有画像に出す文字だけを含むフォントを取得する
 *
 * @param sansText - ゴシックで出す文字すべて
 * @param serifText - 明朝で出す文字すべて
 */
export async function loadAwardShareFonts(
  sansText: string,
  serifText: string
): Promise<AwardShareFont[]> {
  const sans = uniqueCharacters(sansText)
  const serif = uniqueCharacters(serifText)
  return Promise.all([
    fetchGoogleFont(AWARD_SHARE_FONT_FAMILIES.sans, 500, sans),
    fetchGoogleFont(AWARD_SHARE_FONT_FAMILIES.sans, 700, sans),
    fetchGoogleFont(AWARD_SHARE_FONT_FAMILIES.serif, 900, serif),
  ])
}
