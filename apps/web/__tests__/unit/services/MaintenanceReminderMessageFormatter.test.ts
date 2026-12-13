import { describe, expect, test } from 'vitest'
import { MaintenanceReminderMessageFormatter } from '@repo/shared-domain'
import type { MaintenanceReminderItem } from '@repo/shared-types'

/** JST 2027-01-10 00:00（UTC では 1/9） */
const DUE_DATE = new Date('2027-01-09T15:00:00.000Z')

function itemOf(
  overrides: Partial<MaintenanceReminderItem>
): MaintenanceReminderItem {
  return {
    type: 'ENGINE_OIL',
    typeName: 'エンジンオイル',
    stage: 'UPCOMING',
    maintenanceId: 'log-1',
    dueMileage: null,
    remainingMileage: null,
    dueDate: null,
    remainingDays: null,
    ...overrides,
  }
}

describe('MaintenanceReminderMessageFormatter', () => {
  const formatter = new MaintenanceReminderMessageFormatter()

  describe('title', () => {
    test('OVERDUE の項目を含むときは、点検時期を過ぎた項目があることを伝える', () => {
      const title = formatter.title('CB400SF', [
        itemOf({ stage: 'UPCOMING' }),
        itemOf({ type: 'BRAKE_FLUID', stage: 'OVERDUE' }),
      ])

      expect(title).toBe('CB400SFに点検時期を過ぎた項目があります')
    })

    test('UPCOMING の項目だけのときは、点検時期が近づいていることを伝える', () => {
      const title = formatter.title('CB400SF', [
        itemOf({ stage: 'UPCOMING' }),
        itemOf({ type: 'BRAKE_FLUID', stage: 'UPCOMING' }),
      ])

      expect(title).toBe('CB400SFの点検時期が近づいています')
    })
  })

  describe('detail（走行距離）', () => {
    test('残りがあるときは、残りと次の点検の走行距離を表す', () => {
      const detail = formatter.detail(
        itemOf({ dueMileage: 12500, remainingMileage: 320 })
      )

      expect(detail).toBe('あと\u00A0320km（12,500km）')
    })

    test('残りの数値も桁区切りで表す', () => {
      const detail = formatter.detail(
        itemOf({ dueMileage: 12500, remainingMileage: 1500 })
      )

      expect(detail).toBe('あと\u00A01,500km（12,500km）')
    })

    test('残りが 0 のときは、次の点検の走行距離に達したことを表す', () => {
      const detail = formatter.detail(
        itemOf({ stage: 'OVERDUE', dueMileage: 12500, remainingMileage: 0 })
      )

      expect(detail).toBe('12,500km\u00A0に達しました')
    })

    test('超過しているときは、超過した距離と次の点検の走行距離を表す', () => {
      const detail = formatter.detail(
        itemOf({ stage: 'OVERDUE', dueMileage: 12500, remainingMileage: -180 })
      )

      expect(detail).toBe('180km\u00A0超過（12,500km）')
    })
  })

  describe('detail（期間）', () => {
    test('残りがあるときは、JST の日付と残り日数を表す', () => {
      const detail = formatter.detail(
        itemOf({ dueDate: DUE_DATE, remainingDays: 12 })
      )

      expect(detail).toBe('2027年1月10日まで（あと\u00A012日）')
    })

    test('残りが 0 日のときは、今日であることを表す', () => {
      const detail = formatter.detail(
        itemOf({ stage: 'OVERDUE', dueDate: DUE_DATE, remainingDays: 0 })
      )

      expect(detail).toBe('2027年1月10日（今日）')
    })

    test('超過しているときは、JST の日付と超過した日数を表す', () => {
      const detail = formatter.detail(
        itemOf({ stage: 'OVERDUE', dueDate: DUE_DATE, remainingDays: -12 })
      )

      expect(detail).toBe('2027年1月10日（12日超過）')
    })
  })

  test('detail は走行距離と期間の両方があれば「/」でつなぎ、「/」は前の文の行末に残す', () => {
    const detail = formatter.detail(
      itemOf({
        dueMileage: 12500,
        remainingMileage: 320,
        dueDate: DUE_DATE,
        remainingDays: 12,
      })
    )

    expect(detail).toBe(
      'あと\u00A0320km（12,500km）\u00A0/ 2027年1月10日まで（あと\u00A012日）'
    )
  })

  describe('body', () => {
    test('1項目1行で、時期を過ぎた項目を先に並べ、空行のあとに判定に使った走行距離を添える', () => {
      const body = formatter.body(
        [
          itemOf({
            dueMileage: 12500,
            remainingMileage: 320,
            dueDate: DUE_DATE,
            remainingDays: 12,
          }),
          itemOf({
            type: 'BRAKE_FLUID',
            typeName: 'ブレーキ液',
            stage: 'OVERDUE',
            dueDate: DUE_DATE,
            remainingDays: -12,
          }),
        ],
        12180
      )

      expect(body).toBe(
        [
          'ブレーキ液　2027年1月10日（12日超過）',
          'エンジンオイル　あと\u00A0320km（12,500km）\u00A0/ 2027年1月10日まで（あと\u00A012日）',
          '',
          '走行距離は最後に記録した 12,180km をもとにしています',
        ].join('\n')
      )
    })

    test('同じ段階の項目は渡された順のまま並べる', () => {
      const body = formatter.body(
        [
          itemOf({ typeName: 'A', stage: 'UPCOMING', remainingDays: 3 }),
          itemOf({ typeName: 'B', stage: 'OVERDUE', remainingDays: -1 }),
          itemOf({ typeName: 'C', stage: 'UPCOMING', remainingDays: 5 }),
          itemOf({ typeName: 'D', stage: 'OVERDUE', remainingDays: -2 }),
        ].map((item) => ({ ...item, dueDate: DUE_DATE })),
        12180
      )

      expect(body.split('\n').map((line) => line.split('　')[0])).toEqual([
        'B',
        'D',
        'A',
        'C',
      ])
    })

    test('走行距離の目安を使う項目がなければ、走行距離の文を添えない', () => {
      const body = formatter.body(
        [
          itemOf({
            typeName: 'ブレーキ液',
            stage: 'OVERDUE',
            dueDate: DUE_DATE,
            remainingDays: -12,
          }),
        ],
        12180
      )

      expect(body).toBe('ブレーキ液　2027年1月10日（12日超過）')
    })
  })

  describe('includesMileage', () => {
    test('走行距離の目安を使う項目が1つでもあれば true', () => {
      expect(
        formatter.includesMileage([
          itemOf({ dueDate: DUE_DATE, remainingDays: 3 }),
          itemOf({ dueMileage: 12500, remainingMileage: 320 }),
        ])
      ).toBe(true)
    })

    test('期間の目安だけの項目なら false', () => {
      expect(
        formatter.includesMileage([
          itemOf({ dueDate: DUE_DATE, remainingDays: 3 }),
        ])
      ).toBe(false)
    })
  })
})
