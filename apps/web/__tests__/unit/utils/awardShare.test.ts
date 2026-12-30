import { describe, expect, test, vi } from 'vitest'
import {
  buildAwardShareFileName,
  buildAwardShareImagePath,
  buildAwardShareText,
  detectAwardShareSupport,
  isAwardShareCancelled,
} from '@/lib/utils/awardShare'

describe('buildAwardShareImagePath', () => {
  test('形と名前の出し入れをクエリにする', () => {
    expect(
      buildAwardShareImagePath('award-1', {
        format: 'tall',
        includesRider: true,
        includesBike: false,
      })
    ).toBe('/api/v1/awards/award-1/share-image?format=tall&rider=1&bike=0')
  })

  test('IDはパスとして安全な形にする', () => {
    expect(
      buildAwardShareImagePath('a/b', {
        format: 'wide',
        includesRider: false,
        includesBike: true,
      })
    ).toBe('/api/v1/awards/a%2Fb/share-image?format=wide&rider=0&bike=1')
  })
})

describe('buildAwardShareFileName', () => {
  test('形ごとのファイル名にする', () => {
    expect(buildAwardShareFileName('wide')).toBe('motoreco-badge-wide.png')
    expect(buildAwardShareFileName('tall')).toBe('motoreco-badge-tall.png')
  })
})

describe('buildAwardShareText', () => {
  test('バッジの名前とハッシュタグを入れる', () => {
    expect(buildAwardShareText('五万キロの相棒')).toBe(
      'バッジ「五万キロの相棒」を獲得しました #MotoReco'
    )
  })
})

describe('detectAwardShareSupport', () => {
  test('画像を渡せる端末なら files を返す', () => {
    const canShare = vi.fn().mockReturnValue(true)
    expect(detectAwardShareSupport({ share: vi.fn(), canShare })).toBe('files')
    expect(canShare.mock.calls[0]?.[0].files[0].type).toBe('image/png')
  })

  test('画像を渡せない端末なら none を返す', () => {
    expect(
      detectAwardShareSupport({
        share: vi.fn(),
        canShare: vi.fn().mockReturnValue(false),
      })
    ).toBe('none')
  })

  test('Web Share API がなければ none を返す', () => {
    expect(detectAwardShareSupport(undefined)).toBe('none')
    expect(
      detectAwardShareSupport({
        share: undefined as unknown as Navigator['share'],
        canShare: vi.fn(),
      })
    ).toBe('none')
  })
})

describe('isAwardShareCancelled', () => {
  test('共有の画面を閉じただけ（AbortError）なら true', () => {
    expect(isAwardShareCancelled(new DOMException('', 'AbortError'))).toBe(true)
  })

  test('ほかの失敗なら false', () => {
    expect(isAwardShareCancelled(new DOMException('', 'NotAllowedError'))).toBe(
      false
    )
    expect(isAwardShareCancelled(new Error('x'))).toBe(false)
  })
})
