import type { AwardShareImageFormat } from '@repo/shared-types'

/** 共有画像に入れる内容の選び方 */
export type AwardShareImageOptions = {
  format: AwardShareImageFormat
  /** ライダーの名前を入れるか */
  includesRider: boolean
  /** 愛車の名前を入れるか（愛車ごとのバッジのみ効く） */
  includesBike: boolean
}

/**
 * 共有画像の取得先のパスを作る
 */
export function buildAwardShareImagePath(
  userAwardId: string,
  options: AwardShareImageOptions
): string {
  const params = new URLSearchParams({
    format: options.format,
    rider: options.includesRider ? '1' : '0',
    bike: options.includesBike ? '1' : '0',
  })
  return `/api/v1/awards/${encodeURIComponent(userAwardId)}/share-image?${params.toString()}`
}

/**
 * 保存・共有するときのファイル名を作る（例: motoreco-badge-wide.png）
 */
export function buildAwardShareFileName(format: AwardShareImageFormat): string {
  return `motoreco-badge-${format}.png`
}

/**
 * 画像に添えて共有する文を作る
 */
export function buildAwardShareText(title: string): string {
  return `バッジ「${title}」を獲得しました #MotoReco`
}

/**
 * この端末でできる共有のしかた
 *
 * - files: 画像をそのまま SNS などのアプリへ渡せる
 * - none: 画像を渡せない（保存してから投稿してもらう）
 */
export type AwardShareSupport = 'files' | 'none'

/**
 * この端末で画像を共有できるかを調べる
 *
 * @remarks
 * Web Share API で画像を渡せるのは主にスマホのブラウザ。PC のブラウザの多くは
 * 画像を渡せないため、そのときは「保存」だけを出す。
 */
export function detectAwardShareSupport(
  navigatorLike: Pick<Navigator, 'canShare' | 'share'> | undefined
): AwardShareSupport {
  if (!navigatorLike?.share || !navigatorLike.canShare) return 'none'
  const probe = new File([new Uint8Array()], buildAwardShareFileName('wide'), {
    type: 'image/png',
  })
  return navigatorLike.canShare({ files: [probe] }) ? 'files' : 'none'
}

/**
 * 共有の画面を閉じただけ（取りやめ）かを判定する
 *
 * @remarks
 * 共有先を選ばずに閉じると `AbortError` で失敗するが、これはエラーとして知らせない。
 */
export function isAwardShareCancelled(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}
