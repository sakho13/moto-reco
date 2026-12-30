import type { ReactElement } from 'react'
import type { AwardGrade, AwardShareImageFormat } from '@repo/shared-types'
import { themes } from '@repo/theme'
import { formatAwardTier } from '@/components/award/awardGrade'
import {
  getTierDotPositions,
  MEDAL_GLINT_PATH,
  SPROCKET_PATH,
} from '@/components/award/awardMedalShape'
import { SITE_URL } from '@/lib/statics'
import type { AwardShareCard } from '../services/AwardService'
import { AWARD_CATEGORY_ICON_NODES } from './awardCategoryIconNodes'
import { AWARD_SHARE_FONT_FAMILIES } from './awardShareFonts'

/**
 * 共有画像の大きさ
 *
 * - wide: X などのリンクの見た目（1.91:1）
 * - tall: ストーリー（9:16）
 */
export const AWARD_SHARE_IMAGE_SIZES: Readonly<
  Record<AwardShareImageFormat, { width: number; height: number }>
> = {
  wide: { width: 1200, height: 630 },
  tall: { width: 1080, height: 1920 },
}

/** 共有画像はアプリのライトテーマ（カブ・アイボリー）の色で描く */
const COLORS = themes.default.light.colors

/** 格ごとの金属の色（影の色とハイライトの色） */
const METALS: Readonly<Record<AwardGrade, { dark: string; light: string }>> = {
  BRONZE: { dark: COLORS.awardBronze, light: COLORS.awardBronzeLight },
  SILVER: { dark: COLORS.awardSilver, light: COLORS.awardSilverLight },
  GOLD: { dark: COLORS.awardGold, light: COLORS.awardGoldLight },
  PLATINUM: { dark: COLORS.awardPlatinum, light: COLORS.awardPlatinumLight },
}

/** ロゴの横に添えるサイトの名前（例: moto-reco.com） */
const SITE_HOST = new URL(SITE_URL).host

/** ロゴ */
const LOGO_TEXT = 'MotoReco'

/** 見出しの上に出す文言 */
const HEADLINE_TEXT = 'バッジを獲得しました'

/** 横長の画像の、文字の列の幅（1200 − 左右の余白 72×2 − メダル 420 − 間 48） */
const WIDE_TEXT_COLUMN_WIDTH = 588

/** 縦長の画像の、名前の欄の幅 */
const TALL_NAME_BLOCK_WIDTH = 720

/** メダルのまわりに放つ光の筋の数 */
const RAY_COUNT = 24

/**
 * 獲得した日を「2026年12月30日に獲得」の形で表す（日本時間）
 */
export function formatAwardShareDate(achievedAt: Date): string {
  const date = new Intl.DateTimeFormat('ja-JP', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(achievedAt)
  return `${date}に獲得`
}

/**
 * 共有画像に出す文字を、書体ごとに集める（フォントを必要な文字だけに絞るため）
 */
export function collectAwardShareTexts(card: AwardShareCard): {
  sans: string
  serif: string
} {
  return {
    sans: [
      HEADLINE_TEXT,
      card.gradeLabel,
      `${card.categoryName}・${formatAwardTier(card.tier)}`,
      card.description,
      'ライダー',
      '愛車',
      card.riderName ?? '',
      card.bikeName ?? '',
      formatAwardShareDate(card.achievedAt),
      SITE_HOST,
      // 長い名前を切ったときの省略記号
      '…',
    ].join(''),
    serif: `${card.title}${LOGO_TEXT}`,
  }
}

/**
 * 共有画像のメダル（画面のバッジと同じ形・同じ金属の色）
 */
function ShareMedal({
  card,
  size,
  shadowOffset,
}: {
  card: AwardShareCard
  size: number
  shadowOffset: number
}): ReactElement {
  const metal = METALS[card.grade]
  const iconNodes = AWARD_CATEGORY_ICON_NODES[card.category]
  return (
    <svg
      width={size}
      height={size}
      viewBox="-6 -6 112 112"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="metal" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={metal.light} />
          <stop offset="0.48" stopColor={metal.dark} />
          <stop offset="0.78" stopColor={metal.light} />
          <stop offset="1" stopColor={metal.dark} />
        </linearGradient>
        <linearGradient id="bevel" x1="1" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={metal.light} />
          <stop offset="1" stopColor={metal.dark} />
        </linearGradient>
      </defs>
      {/* 硬いオフセットの影（アプリの影と同じく、ぼかさない） */}
      <path
        d={SPROCKET_PATH}
        fill={COLORS.ink}
        fillOpacity="0.18"
        transform={`translate(${shadowOffset} ${shadowOffset * 1.35})`}
      />
      <path
        d={SPROCKET_PATH}
        fill="url(#metal)"
        stroke={metal.dark}
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <circle
        cx="50"
        cy="50"
        r="38"
        fill="url(#bevel)"
        stroke={metal.dark}
        strokeWidth="0.75"
      />
      <circle cx="50" cy="50" r="33" fill={COLORS.awardEnamel} />
      <circle
        cx="50"
        cy="50"
        r="30.5"
        fill="none"
        stroke={metal.light}
        strokeWidth="0.9"
        strokeOpacity="0.55"
      />
      <g
        transform="translate(33 28) scale(1.4167)"
        fill="none"
        stroke={metal.light}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {iconNodes.map((node, index) =>
          node.type === 'path' ? (
            <path key={index} d={node.d} />
          ) : (
            <circle key={index} cx={node.cx} cy={node.cy} r={node.r} />
          )
        )}
      </g>
      {getTierDotPositions(card.totalTierCount).map((position, index) =>
        index < card.tier ? (
          <circle
            key={index}
            cx={position.cx}
            cy={position.cy}
            r="2.1"
            fill={metal.light}
          />
        ) : (
          <circle
            key={index}
            cx={position.cx}
            cy={position.cy}
            r="2.1"
            fill="none"
            stroke={metal.light}
            strokeWidth="0.8"
            strokeOpacity="0.45"
          />
        )
      )}
      <path
        d={MEDAL_GLINT_PATH}
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity="0.6"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  )
}

/**
 * メダルの後ろに放つ光の筋（中心から外へ薄れる）
 *
 * @remarks
 * 細い扇形を中心から外へ透明になるグラデーションで塗る。
 * 背景の色で上から覆うと、近くの帯や文字まで隠れるため使わない。
 */
function ShareRays({
  size,
  boxSize,
  color,
}: {
  /** 光の筋を描く大きさ */
  size: number
  /** 光の筋を置く箱の大きさ（箱の中央に合わせる） */
  boxSize: number
  color: string
}): ReactElement {
  const offset = (size - boxSize) / 2
  /** 1本の筋の太さ（角度） */
  const halfWidth = Math.PI / RAY_COUNT / 3
  const toPoint = (angle: number) =>
    `${(50 + 50 * Math.cos(angle)).toFixed(2)} ${(50 + 50 * Math.sin(angle)).toFixed(2)}`
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      xmlns="http://www.w3.org/2000/svg"
      style={{ position: 'absolute', left: -offset, top: -offset }}
    >
      <defs>
        <radialGradient
          id="ray"
          cx="50"
          cy="50"
          r="50"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0.3" stopColor={color} stopOpacity="0.3" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </radialGradient>
      </defs>
      {Array.from({ length: RAY_COUNT }, (_, index) => {
        const angle = (Math.PI * 2 * index) / RAY_COUNT
        return (
          <path
            key={index}
            d={`M50 50 L${toPoint(angle - halfWidth)} L${toPoint(angle + halfWidth)} Z`}
            fill="url(#ray)"
          />
        )
      })}
    </svg>
  )
}

/** 名前（ライダー・愛車）を1行に収める */
const NAME_TEXT_STYLE = {
  fontWeight: 700,
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
} as const

/**
 * 格の札（例: ゴールド）
 */
function GradeChip({
  card,
  fontSize,
  height,
}: {
  card: AwardShareCard
  fontSize: number
  height: number
}): ReactElement {
  const metal = METALS[card.grade]
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        height,
        padding: `0 ${Math.round(fontSize * 0.8)}px`,
        borderRadius: 3,
        border: `${Math.max(2, Math.round(fontSize / 10))}px solid ${metal.dark}`,
        color: metal.dark,
        fontSize,
        fontWeight: 700,
      }}
    >
      {card.gradeLabel}
    </div>
  )
}

/**
 * 横長（1200×630）の共有画像
 */
function WideShareImage({ card }: { card: AwardShareCard }): ReactElement {
  const metal = METALS[card.grade]
  const titleSize = [...card.title].length <= 7 ? 80 : 64
  const hasNames = card.riderName !== null || card.bikeName !== null
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        position: 'relative',
        alignItems: 'center',
        padding: '56px 72px 56px 72px',
        background: COLORS.background,
        color: COLORS.ink,
        fontFamily: AWARD_SHARE_FONT_FAMILIES.sans,
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          bottom: 0,
          width: 16,
          background: COLORS.product,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: 16,
          top: 0,
          bottom: 0,
          width: 4,
          background: COLORS.cloud,
        }}
      />

      <div
        style={{
          display: 'flex',
          position: 'relative',
          width: 420,
          height: 420,
          flexShrink: 0,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ShareRays size={560} boxSize={420} color={metal.dark} />
        <ShareMedal card={card} size={360} shadowOffset={4} />
      </div>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          width: WIDE_TEXT_COLUMN_WIDTH,
          marginLeft: 48,
        }}
      >
        <div
          style={{
            display: 'flex',
            fontSize: 22,
            fontWeight: 500,
            color: COLORS.inkLight,
          }}
        >
          {HEADLINE_TEXT}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', marginTop: 18 }}>
          <GradeChip card={card} fontSize={20} height={36} />
          <div
            style={{
              display: 'flex',
              marginLeft: 12,
              fontSize: 20,
              fontWeight: 500,
              color: COLORS.inkLight,
            }}
          >
            {`${card.categoryName}・${formatAwardTier(card.tier)}`}
          </div>
        </div>
        <div
          style={{
            display: 'flex',
            marginTop: 18,
            fontFamily: AWARD_SHARE_FONT_FAMILIES.serif,
            fontWeight: 900,
            fontSize: titleSize,
            lineHeight: 1.15,
            letterSpacing: '0.02em',
          }}
        >
          {card.title}
        </div>
        <div
          style={{
            display: 'flex',
            marginTop: 18,
            fontSize: 24,
            fontWeight: 500,
            lineHeight: 1.5,
          }}
        >
          {card.description}
        </div>
        {hasNames && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              marginTop: 28,
              paddingTop: 20,
              borderTop: `3px solid ${COLORS.ink}`,
            }}
          >
            {card.riderName !== null && (
              <NameRow
                label="ライダー"
                name={card.riderName}
                labelSize={18}
                nameSize={30}
                labelWidth={96}
              />
            )}
            {card.bikeName !== null && (
              <NameRow
                label="愛車"
                name={card.bikeName}
                labelSize={18}
                nameSize={30}
                labelWidth={96}
              />
            )}
          </div>
        )}
      </div>

      <div
        style={{
          position: 'absolute',
          left: 92,
          right: 72,
          bottom: 32,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          fontSize: 18,
          fontWeight: 500,
          color: COLORS.inkLight,
        }}
      >
        <div style={{ display: 'flex' }}>
          {formatAwardShareDate(card.achievedAt)}
        </div>
        <ShareLogo logoSize={26} hostSize={18} />
      </div>
    </div>
  )
}

/**
 * 縦長（1080×1920）の共有画像
 *
 * @remarks
 * 上下 260px ほどは、ストーリーの画面で名前や返信欄が重なるため空けておく。
 */
function TallShareImage({ card }: { card: AwardShareCard }): ReactElement {
  const metal = METALS[card.grade]
  const titleSize = [...card.title].length <= 6 ? 136 : 104
  const hasNames = card.riderName !== null || card.bikeName !== null
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        position: 'relative',
        flexDirection: 'column',
        alignItems: 'center',
        padding: '260px 96px 0',
        background: COLORS.background,
        color: COLORS.ink,
        fontFamily: AWARD_SHARE_FONT_FAMILIES.sans,
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 0,
          height: 24,
          background: COLORS.product,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 24,
          height: 6,
          background: COLORS.cloud,
        }}
      />

      <div
        style={{
          display: 'flex',
          fontSize: 40,
          fontWeight: 500,
          color: COLORS.inkLight,
        }}
      >
        {HEADLINE_TEXT}
      </div>
      <div
        style={{
          display: 'flex',
          position: 'relative',
          width: 720,
          height: 720,
          marginTop: 24,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ShareRays size={940} boxSize={720} color={metal.dark} />
        <ShareMedal card={card} size={620} shadowOffset={5} />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', marginTop: 24 }}>
        <GradeChip card={card} fontSize={34} height={60} />
        <div
          style={{
            display: 'flex',
            marginLeft: 20,
            fontSize: 34,
            fontWeight: 500,
            color: COLORS.inkLight,
          }}
        >
          {`${card.categoryName}・${formatAwardTier(card.tier)}`}
        </div>
      </div>
      <div
        style={{
          display: 'flex',
          marginTop: 32,
          fontFamily: AWARD_SHARE_FONT_FAMILIES.serif,
          fontWeight: 900,
          fontSize: titleSize,
          lineHeight: 1.15,
          letterSpacing: '0.02em',
          textAlign: 'center',
        }}
      >
        {card.title}
      </div>
      <div
        style={{
          display: 'flex',
          marginTop: 24,
          fontSize: 40,
          fontWeight: 500,
          lineHeight: 1.5,
          textAlign: 'center',
        }}
      >
        {card.description}
      </div>
      {hasNames && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            width: TALL_NAME_BLOCK_WIDTH,
            marginTop: 48,
            paddingTop: 28,
            borderTop: `4px solid ${COLORS.ink}`,
          }}
        >
          {card.riderName !== null && (
            <NameRow
              label="ライダー"
              name={card.riderName}
              labelSize={32}
              nameSize={52}
              labelWidth={0}
            />
          )}
          {card.bikeName !== null && (
            <NameRow
              label="愛車"
              name={card.bikeName}
              labelSize={32}
              nameSize={52}
              labelWidth={0}
            />
          )}
        </div>
      )}

      <div
        style={{
          position: 'absolute',
          left: 96,
          right: 96,
          bottom: 120,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          fontSize: 30,
          fontWeight: 500,
          color: COLORS.inkLight,
        }}
      >
        <div style={{ display: 'flex', marginBottom: 12 }}>
          {formatAwardShareDate(card.achievedAt)}
        </div>
        <ShareLogo logoSize={48} hostSize={30} />
      </div>
    </div>
  )
}

/**
 * 名前の行（ライダー・愛車）
 *
 * @param labelWidth - 見出しの幅。0 のときは名前と並べて中央に寄せる（縦長）
 */
function NameRow({
  label,
  name,
  labelSize,
  nameSize,
  labelWidth,
}: {
  label: string
  name: string
  labelSize: number
  nameSize: number
  labelWidth: number
}): ReactElement {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'baseline',
        justifyContent: labelWidth === 0 ? 'center' : 'flex-start',
        marginTop: 4,
        width: '100%',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexShrink: 0,
          ...(labelWidth === 0 ? { marginRight: 28 } : { width: labelWidth }),
          fontSize: labelSize,
          fontWeight: 500,
          color: COLORS.inkLight,
        }}
      >
        {label}
      </div>
      <div
        style={{
          display: 'block',
          flexShrink: 1,
          minWidth: 0,
          fontSize: nameSize,
          lineHeight: 1.45,
          ...NAME_TEXT_STYLE,
        }}
      >
        {name}
      </div>
    </div>
  )
}

/**
 * ロゴとサイトの名前
 */
function ShareLogo({
  logoSize,
  hostSize,
}: {
  logoSize: number
  hostSize: number
}): ReactElement {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end' }}>
      <div
        style={{
          display: 'flex',
          fontFamily: AWARD_SHARE_FONT_FAMILIES.serif,
          fontWeight: 900,
          fontSize: logoSize,
          color: COLORS.product,
          lineHeight: 1,
        }}
      >
        {LOGO_TEXT}
      </div>
      <div
        style={{
          display: 'flex',
          marginLeft: Math.round(hostSize * 0.75),
          fontSize: hostSize,
          lineHeight: 1.1,
        }}
      >
        {SITE_HOST}
      </div>
    </div>
  )
}

/**
 * バッジの共有画像（A案「表彰」: アイボリーの地にタスマニアレッドの帯）
 */
export function AwardShareImage({
  card,
  format,
}: {
  card: AwardShareCard
  format: AwardShareImageFormat
}): ReactElement {
  return format === 'wide' ? (
    <WideShareImage card={card} />
  ) : (
    <TallShareImage card={card} />
  )
}
