import { describe, expect, test } from 'vitest'
import {
  AWARD_DEFINITIONS,
  AWARD_GRADE_LABELS,
  getAwardGrade,
  getAwardGradeOf,
} from '@repo/shared-domain'

describe('getAwardGrade', () => {
  test('6段階の指標は ブロンズ2・シルバー2・ゴールド1・プラチナ1 になる', () => {
    const grades = [1, 2, 3, 4, 5, 6].map((tier) => getAwardGrade(tier, 6))
    expect(grades).toEqual([
      'BRONZE',
      'BRONZE',
      'SILVER',
      'SILVER',
      'GOLD',
      'PLATINUM',
    ])
  })

  test('7段階の指標はゴールドが2つになり、最後の段だけがプラチナになる', () => {
    const grades = [1, 2, 3, 4, 5, 6, 7].map((tier) => getAwardGrade(tier, 7))
    expect(grades).toEqual([
      'BRONZE',
      'BRONZE',
      'SILVER',
      'SILVER',
      'GOLD',
      'GOLD',
      'PLATINUM',
    ])
  })
})

describe('getAwardGrade（段階の少ない指標）', () => {
  test('5段階の指標は最後の段の手前がゴールドになり、4つの格がそろう', () => {
    const grades = [1, 2, 3, 4, 5].map((tier) => getAwardGrade(tier, 5))
    expect(grades).toEqual(['BRONZE', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM'])
  })
})

describe('getAwardGradeOf', () => {
  test('どの指標も最初の段はブロンズ、最後の段はプラチナになる', () => {
    for (const definition of AWARD_DEFINITIONS) {
      const lastTier = definition.tiers.length
      expect(getAwardGradeOf(definition.category, 1)).toBe('BRONZE')
      expect(getAwardGradeOf(definition.category, lastTier)).toBe('PLATINUM')
    }
  })

  test('どの指標にもゴールドの段がある', () => {
    for (const definition of AWARD_DEFINITIONS) {
      const grades = definition.tiers.map((t) =>
        getAwardGradeOf(definition.category, t.tier)
      )
      expect(grades).toContain('GOLD')
    }
  })

  test('給油回数（7段階）の六段はゴールド', () => {
    expect(getAwardGradeOf('FUEL_COUNT', 6)).toBe('GOLD')
  })

  test('寄り道（5段階）の四段はゴールド', () => {
    expect(getAwardGradeOf('TOURING_SPOT', 4)).toBe('GOLD')
  })

  test('愛車の登録（5段階）は一段がブロンズ、最後の十台がプラチナ', () => {
    expect(getAwardGradeOf('BIKE_COUNT', 1)).toBe('BRONZE')
    expect(getAwardGradeOf('BIKE_COUNT', 5)).toBe('PLATINUM')
  })
})

describe('AWARD_GRADE_LABELS', () => {
  test('格の表示名', () => {
    expect(AWARD_GRADE_LABELS).toEqual({
      BRONZE: 'ブロンズ',
      SILVER: 'シルバー',
      GOLD: 'ゴールド',
      PLATINUM: 'プラチナ',
    })
  })
})
