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

      expect(detail).toBe('あと 320km（12,500km）')
    })

    test('残りの数値も桁区切りで表す', () => {
      const detail = formatter.detail(
        itemOf({ dueMileage: 12500, remainingMileage: 1500 })
      )

      expect(detail).toBe('あと 1,500km（12,500km）')
    })

    test('残りが 0 のときは、次の点検の走行距離に達したことを表す', () => {
      const detail = formatter.detail(
        itemOf({ stage: 'OVERDUE', dueMileage: 12500, remainingMileage: 0 })
      )

      expect(detail).toBe('12,500km に達しました')
    })

    test('超過しているときは、超過した距離と次の点検の走行距離を表す', () => {
      const detail = formatter.detail(
        itemOf({ stage: 'OVERDUE', dueMileage: 12500, remainingMileage: -180 })
      )

      expect(detail).toBe('180km 超過（12,500km）')
    })
  })

  describe('detail（期間）', () => {
    test('残りがあるときは、JST の日付と残り日数を表す', () => {
      const detail = formatter.detail(
        itemOf({ dueDate: DUE_DATE, remainingDays: 12 })
      )

      expect(detail).toBe('2027年1月10日まで（あと 12日）')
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

  test('detail は走行距離と期間の両方があれば「 / 」でつなぐ', () => {
    const detail = formatter.detail(
      itemOf({
        dueMileage: 12500,
        remainingMileage: 320,
        dueDate: DUE_DATE,
        remainingDays: 12,
      })
    )

    expect(detail).toBe(
      'あと 320km（12,500km） / 2027年1月10日まで（あと 12日）'
    )
  })

  test('body は1項目1行で並べ、空行のあとに判定に使った走行距離を添える', () => {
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
        'エンジンオイル　あと 320km（12,500km） / 2027年1月10日まで（あと 12日）',
        'ブレーキ液　2027年1月10日（12日超過）',
        '',
        '走行距離は最後に記録した 12,180km をもとにしています',
      ].join('\n')
    )
  })
})
