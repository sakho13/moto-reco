import { describe, expect, test } from 'vitest'
import {
  collectAwardShareTexts,
  formatAwardShareDate,
} from '@/lib/api/server/awardShare/AwardShareImage'
import type { AwardShareCard } from '@/lib/api/server/services/AwardService'

const card: AwardShareCard = {
  category: 'BIKE_ODOMETER',
  tier: 5,
  totalTierCount: 6,
  grade: 'GOLD',
  gradeLabel: 'ゴールド',
  categoryName: '愛車総走行距離',
  title: '五万キロの相棒',
  description: '愛車のオドメーターが50,000kmに届いた',
  riderName: 'ハルカ',
  bikeName: '相棒号',
  achievedAt: new Date('2026-12-30T03:00:00Z'),
}

describe('formatAwardShareDate', () => {
  test('日本時間の日付で「〇年〇月〇日に獲得」と表す', () => {
    expect(formatAwardShareDate(new Date('2026-12-30T03:00:00Z'))).toBe(
      '2026年12月30日に獲得'
    )
  })

  test('UTC では前日でも、日本時間で日付が変わっていれば翌日にする', () => {
    expect(formatAwardShareDate(new Date('2026-12-29T15:30:00Z'))).toBe(
      '2026年12月30日に獲得'
    )
  })
})

describe('collectAwardShareTexts', () => {
  test('ゴシックに名前・説明・段階を、明朝にバッジの名前とロゴを集める', () => {
    const texts = collectAwardShareTexts(card)

    for (const text of [
      'バッジを獲得しました',
      'ゴールド',
      '愛車総走行距離・五段',
      '愛車のオドメーターが50,000kmに届いた',
      'ハルカ',
      '相棒号',
      '2026年12月30日に獲得',
      'moto-reco.com',
      '…',
    ]) {
      expect(texts.sans).toContain(text)
    }
    expect(texts.serif).toBe('五万キロの相棒MotoReco')
  })

  test('名前を入れないときは、名前の文字を集めない', () => {
    const texts = collectAwardShareTexts({
      ...card,
      riderName: null,
      bikeName: null,
    })

    expect(texts.sans).not.toContain('ハルカ')
    expect(texts.sans).not.toContain('相棒号')
  })
})
