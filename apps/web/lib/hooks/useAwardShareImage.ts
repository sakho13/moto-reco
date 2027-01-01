'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { authenticatedFetch } from '@/lib/api/client'
import {
  type AwardShareImageOptions,
  buildAwardShareImagePath,
} from '@/lib/utils/awardShare'

/** 取得した共有画像1枚分 */
type AwardShareImage = {
  blob: Blob
  /** プレビューに使う一時的な URL */
  url: string
}

type AwardShareImageState =
  | { status: 'loading' }
  | { status: 'ready'; image: AwardShareImage }
  | { status: 'error' }

/**
 * バッジの共有画像を取得するフック
 *
 * @remarks
 * 画像は認証付きで取得するため `<img src>` に API の URL を直接書けず、Blob で受け取って一時的な URL にする。
 * 名前の出し入れや形を切り替えて戻ったときに取り直さないよう、取得した画像は選び方ごとに持っておき、
 * シートを閉じたときにまとめて手放す。
 */
export function useAwardShareImage(
  userAwardId: string,
  options: AwardShareImageOptions
): AwardShareImageState & { retry: () => void } {
  const path = buildAwardShareImagePath(userAwardId, options)
  const cacheRef = useRef(new Map<string, AwardShareImage>())
  const [state, setState] = useState<AwardShareImageState>({
    status: 'loading',
  })
  const [attempt, setAttempt] = useState(0)

  // biome-ignore lint/correctness/useExhaustiveDependencies: attempt は「もう一度」で取り直すためだけに依存に入れる
  useEffect(() => {
    const cached = cacheRef.current.get(path)
    if (cached) {
      setState({ status: 'ready', image: cached })
      return
    }

    let isCurrent = true
    setState({ status: 'loading' })
    authenticatedFetch(path, { method: 'GET' })
      .then(async (response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        const blob = await response.blob()
        const image = { blob, url: URL.createObjectURL(blob) }
        cacheRef.current.set(path, image)
        if (isCurrent) setState({ status: 'ready', image })
      })
      .catch(() => {
        if (isCurrent) setState({ status: 'error' })
      })
    return () => {
      isCurrent = false
    }
  }, [path, attempt])

  useEffect(() => {
    const cache = cacheRef.current
    return () => {
      for (const image of cache.values()) URL.revokeObjectURL(image.url)
      cache.clear()
    }
  }, [])

  const retry = useCallback(() => setAttempt((count) => count + 1), [])

  return { ...state, retry }
}
