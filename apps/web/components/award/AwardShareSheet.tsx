'use client'

import { Download, Share } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import useSWR from 'swr'
import type { AwardScope, AwardShareImageFormat } from '@repo/shared-types'
import { Button } from '@repo/ui/button'
import { toast } from '@repo/ui/sonner'
import { ModalBase } from '@/components/common/ModalBase'
import { apiGet } from '@/lib/api/client'
import { useAwardShareImage } from '@/lib/hooks/useAwardShareImage'
import {
  type AwardShareSupport,
  buildAwardShareFileName,
  buildAwardShareText,
  detectAwardShareSupport,
  isAwardShareCancelled,
} from '@/lib/utils/awardShare'
import styles from './AwardShareSheet.module.css'

/** 共有するバッジ */
export type AwardShareTarget = {
  userAwardId: string
  title: string
  scope: AwardScope
}

type Props = {
  target: AwardShareTarget
  onClose: () => void
}

/** 画像の形の選択肢 */
const FORMAT_OPTIONS: readonly {
  value: AwardShareImageFormat
  label: string
}[] = [
  { value: 'wide', label: '横長（X など）' },
  { value: 'tall', label: '縦長（ストーリー）' },
]

/**
 * バッジを SNS などへ共有するシート
 *
 * @remarks
 * プレビューにはサーバーで描いた共有画像そのものを出す（保存・共有する画像と見た目がずれないように）。
 * 画像を渡せる端末（主にスマホ）では「共有する」で SNS などのアプリへ渡し、
 * 渡せない端末（多くの PC）では「保存」だけを出す。
 * ゲストの名前は自動で付けた仮の名前のため、ライダーの名前は選ばせない（サーバーでも入れない）。
 */
export function AwardShareSheet({ target, onClose }: Props) {
  const [format, setFormat] = useState<AwardShareImageFormat>('wide')
  const [includesRider, setIncludesRider] = useState(true)
  const [includesBike, setIncludesBike] = useState(true)
  const [support, setSupport] = useState<AwardShareSupport>('none')
  const [isSharing, setIsSharing] = useState(false)
  const formatGroupId = useId()

  const { data: profile } = useSWR('/api/v1/user/profile', async (url) => {
    const response = await apiGet(url)
    return response.data
  })
  const canIncludeRider = profile !== undefined && profile.role !== 'GUEST'
  const canIncludeBike = target.scope === 'MY_BIKE'

  const image = useAwardShareImage(target.userAwardId, {
    format,
    includesRider: canIncludeRider && includesRider,
    includesBike: canIncludeBike && includesBike,
  })

  // 共有できるかはブラウザでしか分からないため、表示のあとで調べる
  useEffect(() => {
    setSupport(detectAwardShareSupport(navigator))
  }, [])

  const fileName = buildAwardShareFileName(format)

  const handleSave = () => {
    if (image.status !== 'ready') return
    const link = document.createElement('a')
    link.href = image.image.url
    link.download = fileName
    link.click()
  }

  const handleShare = async () => {
    if (image.status !== 'ready') return
    setIsSharing(true)
    try {
      await navigator.share({
        files: [new File([image.image.blob], fileName, { type: 'image/png' })],
        text: buildAwardShareText(target.title),
      })
    } catch (error) {
      if (!isAwardShareCancelled(error)) {
        toast.error('共有できませんでした。画像を保存してから投稿してください')
      }
    } finally {
      setIsSharing(false)
    }
  }

  const isReady = image.status === 'ready'

  return (
    <ModalBase title="バッジを共有" onClose={onClose} layout="sheet">
      <div className={styles.body} data-testid="award-share-sheet">
        <div className={styles.preview} aria-live="polite">
          {image.status === 'ready' && (
            // biome-ignore lint/performance/noImgElement: 認証付きで取得した画像の一時的な URL を出すため next/image は使えない
            <img
              src={image.image.url}
              alt={`共有する画像のプレビュー（${format === 'wide' ? '横長' : '縦長'}）`}
              className={`${styles.previewImage} ${format === 'wide' ? styles.previewWide : styles.previewTall}`}
            />
          )}
          {image.status === 'loading' && (
            <p className={styles.previewMessage}>画像を作っています…</p>
          )}
          {image.status === 'error' && (
            <div className={styles.previewError}>
              <p className={styles.previewMessage}>画像を作れませんでした</p>
              <Button
                type="button"
                variant="cloud"
                size="sm"
                onClick={image.retry}
              >
                もう一度作る
              </Button>
            </div>
          )}
        </div>

        <div
          role="radiogroup"
          aria-labelledby={formatGroupId}
          className={styles.formats}
        >
          <span id={formatGroupId} className={styles.visuallyHidden}>
            画像の形
          </span>
          {FORMAT_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={format === option.value}
              className={styles.formatOption}
              onClick={() => setFormat(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>

        {(canIncludeRider || canIncludeBike) && (
          <div className={styles.switches}>
            {canIncludeRider && (
              <ShareSwitch
                label="ライダーの名前を入れる"
                caption={profile.name}
                checked={includesRider}
                onChange={setIncludesRider}
              />
            )}
            {canIncludeBike && (
              <ShareSwitch
                label="愛車の名前を入れる"
                caption="獲得したときの名前で入れます"
                checked={includesBike}
                onChange={setIncludesBike}
              />
            )}
          </div>
        )}

        <div
          className={`${styles.actions} ${support === 'files' ? styles.actionsWithShare : ''}`}
        >
          <Button
            type="button"
            variant="cloud"
            outline
            fullWidth
            disabled={!isReady}
            onClick={handleSave}
          >
            <Download aria-hidden="true" className={styles.actionIcon} />
            保存
          </Button>
          {support === 'files' && (
            <Button
              type="button"
              fullWidth
              disabled={!isReady}
              loading={isSharing}
              onClick={handleShare}
            >
              <Share aria-hidden="true" className={styles.actionIcon} />
              共有する
            </Button>
          )}
        </div>
        {support === 'none' && (
          <p className={styles.hint}>
            保存した画像を、SNS などの投稿に添えてください。
          </p>
        )}
      </div>
    </ModalBase>
  )
}

/**
 * 名前を入れるかを切り替えるスイッチ
 */
function ShareSwitch({
  label,
  caption,
  checked,
  onChange,
}: {
  label: string
  caption: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className={styles.switchRow}>
      <span className={styles.switchText}>
        <span className={styles.switchLabel}>{label}</span>
        <span className={styles.switchCaption}>{caption}</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        className={styles.switchInput}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className={styles.switchTrack} aria-hidden="true">
        <span className={styles.switchThumb} />
      </span>
    </label>
  )
}
