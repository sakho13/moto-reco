import { describe, expect, test } from 'vitest'
import {
  type MaintenanceReminderEvaluationInput,
  MaintenanceReminderEvaluationService,
  type MaintenanceReminderLogSummary,
} from '@repo/shared-domain'

type ReminderTargetItem = MaintenanceReminderEvaluationInput['items'][number]

const engineOilItem: ReminderTargetItem = {
  type: 'ENGINE_OIL',
  typeName: 'エンジンオイル',
  recommendedMileageInterval: 3000,
  recommendedPeriodMonths: 6,
  isEnabled: true,
}

const driveChainItem: ReminderTargetItem = {
  type: 'DRIVE_CHAIN',
  typeName: 'ドライブチェーン',
  recommendedMileageInterval: 20000,
  recommendedPeriodMonths: null,
  isEnabled: true,
}

const brakeFluidItem: ReminderTargetItem = {
  type: 'BRAKE_FLUID',
  typeName: 'ブレーキ液',
  recommendedMileageInterval: null,
  recommendedPeriodMonths: 6,
  isEnabled: true,
}

const lightItem: ReminderTargetItem = {
  type: 'LIGHT',
  typeName: 'ライト',
  recommendedMileageInterval: null,
  recommendedPeriodMonths: null,
  isEnabled: true,
}

function logOf(
  id: string,
  performedAt: string,
  mileage: number,
  types: MaintenanceReminderLogSummary['types']
): MaintenanceReminderLogSummary {
  return { id, performedAt: new Date(performedAt), mileage, types }
}

/** JST 2026-12-13 12:00 */
const NOW = '2026-12-13T03:00:00.000Z'

describe('MaintenanceReminderEvaluationService', () => {
  const service = new MaintenanceReminderEvaluationService()

  const evaluate = (overrides: Partial<MaintenanceReminderEvaluationInput>) =>
    service.evaluate({
      now: new Date(NOW),
      currentMileage: 10000,
      items: [],
      maintenanceLogs: [],
      mileageBefore: 500,
      daysBefore: 14,
      sentKeys: [],
      ...overrides,
    })

  describe('走行距離だけの項目', () => {
    const maintenanceLogs = [
      logOf('log-chain', '2026-01-10T00:00:00.000Z', 10000, ['DRIVE_CHAIN']),
    ]

    test('残りが mileageBefore 以下なら UPCOMING になり、次の点検の走行距離と残りを返す', () => {
      const result = evaluate({
        currentMileage: 29680,
        items: [driveChainItem],
        maintenanceLogs,
      })

      expect(result.reminders).toEqual([
        {
          type: 'DRIVE_CHAIN',
          typeName: 'ドライブチェーン',
          stage: 'UPCOMING',
          maintenanceId: 'log-chain',
          dueMileage: 30000, // 10000 + 20000
          remainingMileage: 320, // 30000 - 29680
          dueDate: null,
          remainingDays: null,
        },
      ])
      expect(result.keysToRecord).toEqual([
        { type: 'DRIVE_CHAIN', maintenanceId: 'log-chain', stage: 'UPCOMING' },
      ])
    })

    test('残りがちょうど mileageBefore なら UPCOMING になる', () => {
      const result = evaluate({
        currentMileage: 29500,
        items: [driveChainItem],
        maintenanceLogs,
      })

      expect(result.reminders).toHaveLength(1)
      expect(result.reminders[0]).toMatchObject({
        stage: 'UPCOMING',
        remainingMileage: 500,
      })
    })

    test('残りが mileageBefore より多ければ知らせない', () => {
      const result = evaluate({
        currentMileage: 29499,
        items: [driveChainItem],
        maintenanceLogs,
      })

      expect(result).toEqual({ reminders: [], keysToRecord: [] })
    })

    test('残りがちょうど 0 なら OVERDUE になる', () => {
      const result = evaluate({
        currentMileage: 30000,
        items: [driveChainItem],
        maintenanceLogs,
      })

      expect(result.reminders[0]).toMatchObject({
        stage: 'OVERDUE',
        dueMileage: 30000,
        remainingMileage: 0,
      })
    })

    test('超過していれば OVERDUE になり、残りは負の値になる', () => {
      const result = evaluate({
        currentMileage: 30180,
        items: [driveChainItem],
        maintenanceLogs,
      })

      expect(result.reminders[0]).toMatchObject({
        stage: 'OVERDUE',
        dueMileage: 30000,
        remainingMileage: -180,
      })
    })
  })

  describe('期間だけの項目', () => {
    // JST 2026-06-24 09:00 + 6か月 → JST 2026-12-24 09:00
    const maintenanceLogs = [
      logOf('log-brake', '2026-06-24T00:00:00.000Z', 9000, ['BRAKE_FLUID']),
    ]

    test('残り日数が daysBefore 以下なら UPCOMING になり、次の点検の日付と残り日数を返す', () => {
      const result = evaluate({ items: [brakeFluidItem], maintenanceLogs })

      expect(result.reminders).toEqual([
        {
          type: 'BRAKE_FLUID',
          typeName: 'ブレーキ液',
          stage: 'UPCOMING',
          maintenanceId: 'log-brake',
          dueMileage: null,
          remainingMileage: null,
          dueDate: new Date('2026-12-24T00:00:00.000Z'),
          remainingDays: 11, // JST 12/13 → 12/24
        },
      ])
      expect(result.keysToRecord).toEqual([
        { type: 'BRAKE_FLUID', maintenanceId: 'log-brake', stage: 'UPCOMING' },
      ])
    })

    test('残り日数がちょうど daysBefore なら UPCOMING になる', () => {
      const result = evaluate({
        now: new Date('2026-12-10T03:00:00.000Z'),
        items: [brakeFluidItem],
        maintenanceLogs,
      })

      expect(result.reminders[0]).toMatchObject({
        stage: 'UPCOMING',
        remainingDays: 14,
      })
    })

    test('残り日数が daysBefore より多ければ知らせない', () => {
      const result = evaluate({
        now: new Date('2026-12-09T03:00:00.000Z'),
        items: [brakeFluidItem],
        maintenanceLogs,
      })

      expect(result).toEqual({ reminders: [], keysToRecord: [] })
    })

    test('点検の日の当日は残り 0 日で OVERDUE になる', () => {
      const result = evaluate({
        now: new Date('2026-12-24T03:00:00.000Z'),
        items: [brakeFluidItem],
        maintenanceLogs,
      })

      expect(result.reminders[0]).toMatchObject({
        stage: 'OVERDUE',
        remainingDays: 0,
      })
    })

    test('点検の日を過ぎていれば OVERDUE になり、残り日数は負の値になる', () => {
      const result = evaluate({
        now: new Date('2027-01-05T03:00:00.000Z'),
        items: [brakeFluidItem],
        maintenanceLogs,
      })

      expect(result.reminders[0]).toMatchObject({
        stage: 'OVERDUE',
        remainingDays: -12, // JST 12/24 → 2027/1/5
      })
    })
  })

  describe('走行距離と期間の両方がある項目', () => {
    // 次の点検は 13000km と JST 2027-03-01 09:00
    const maintenanceLogs = [
      logOf('log-oil', '2026-09-01T00:00:00.000Z', 10000, ['ENGINE_OIL']),
    ]

    test('走行距離だけが mileageBefore 以下でも UPCOMING になり、両方の値を返す', () => {
      const result = evaluate({
        currentMileage: 12600,
        items: [engineOilItem],
        maintenanceLogs,
      })

      expect(result.reminders).toEqual([
        {
          type: 'ENGINE_OIL',
          typeName: 'エンジンオイル',
          stage: 'UPCOMING',
          maintenanceId: 'log-oil',
          dueMileage: 13000,
          remainingMileage: 400,
          dueDate: new Date('2027-03-01T00:00:00.000Z'),
          remainingDays: 78, // JST 2026/12/13 → 2027/3/1
        },
      ])
    })

    test('期間だけが daysBefore 以下でも UPCOMING になる', () => {
      const result = evaluate({
        now: new Date('2027-02-20T03:00:00.000Z'),
        currentMileage: 11000,
        items: [engineOilItem],
        maintenanceLogs,
      })

      expect(result.reminders[0]).toMatchObject({
        stage: 'UPCOMING',
        remainingMileage: 2000,
        remainingDays: 9,
      })
    })

    test('期間が超過していれば、走行距離に余裕があっても OVERDUE になる', () => {
      const result = evaluate({
        now: new Date('2027-03-02T03:00:00.000Z'),
        currentMileage: 11000,
        items: [engineOilItem],
        maintenanceLogs,
      })

      expect(result.reminders[0]).toMatchObject({
        stage: 'OVERDUE',
        remainingMileage: 2000,
        remainingDays: -1,
      })
    })

    test('走行距離が超過していれば、期間に余裕があっても OVERDUE になる', () => {
      const result = evaluate({
        currentMileage: 13050,
        items: [engineOilItem],
        maintenanceLogs,
      })

      expect(result.reminders[0]).toMatchObject({
        stage: 'OVERDUE',
        remainingMileage: -50,
        remainingDays: 78,
      })
    })

    test('どちらにも余裕があれば知らせない', () => {
      const result = evaluate({
        currentMileage: 12000,
        items: [engineOilItem],
        maintenanceLogs,
      })

      expect(result).toEqual({ reminders: [], keysToRecord: [] })
    })
  })

  describe('点検間隔が mileageBefore・daysBefore 以下の項目', () => {
    // 次の点検は 13000km と JST 2027-03-01 09:00
    const maintenanceLogs = [
      logOf('log-oil', '2026-09-01T00:00:00.000Z', 10000, ['ENGINE_OIL']),
    ]

    test.each([3000, 5000])(
      '走行距離の間隔が 3000km で mileageBefore が %skm なら、整備した直後に知らせない',
      (mileageBefore) => {
        const result = evaluate({
          mileageBefore,
          currentMileage: 10000,
          items: [engineOilItem],
          maintenanceLogs,
        })

        expect(result).toEqual({ reminders: [], keysToRecord: [] })
      }
    )

    test('走行距離の間隔が mileageBefore より長ければ UPCOMING になる', () => {
      const result = evaluate({
        mileageBefore: 2900,
        currentMileage: 10100,
        items: [engineOilItem],
        maintenanceLogs,
      })

      expect(result.reminders[0]).toMatchObject({
        stage: 'UPCOMING',
        remainingMileage: 2900,
      })
    })

    test('点検の走行距離に達すれば OVERDUE になる', () => {
      const result = evaluate({
        mileageBefore: 5000,
        currentMileage: 13000,
        items: [engineOilItem],
        maintenanceLogs,
      })

      expect(result.reminders[0]).toMatchObject({
        stage: 'OVERDUE',
        remainingMileage: 0,
      })
    })

    test('期間が daysBefore に達していれば、走行距離で知らせない項目も UPCOMING になる', () => {
      const result = evaluate({
        now: new Date('2027-02-20T03:00:00.000Z'),
        mileageBefore: 5000,
        currentMileage: 11000,
        items: [engineOilItem],
        maintenanceLogs,
      })

      expect(result.reminders[0]).toMatchObject({
        stage: 'UPCOMING',
        remainingDays: 9,
      })
    })

    test('期間の間隔が daysBefore 以下なら、点検の日まで知らせない', () => {
      const monthlyItem = { ...brakeFluidItem, recommendedPeriodMonths: 1 }
      // 次の点検は JST 2027-01-12 09:00（31日後）
      const monthlyLogs = [
        logOf('log-brake', '2026-12-12T00:00:00.000Z', 9000, ['BRAKE_FLUID']),
      ]
      const evaluateAt = (now: string, daysBefore: number) =>
        evaluate({
          now: new Date(now),
          daysBefore,
          items: [monthlyItem],
          maintenanceLogs: monthlyLogs,
        }).reminders.map((reminder) => reminder.stage)

      expect(evaluateAt(NOW, 31)).toEqual([])
      expect(evaluateAt(NOW, 30)).toEqual(['UPCOMING'])
      expect(evaluateAt('2027-01-12T03:00:00.000Z', 31)).toEqual(['OVERDUE'])
    })
  })

  describe('対象外の項目', () => {
    test('その種別を含む整備記録がない項目は知らせない', () => {
      const result = evaluate({
        currentMileage: 50000,
        items: [driveChainItem],
        maintenanceLogs: [
          logOf('log-oil', '2026-01-10T00:00:00.000Z', 10000, ['ENGINE_OIL']),
        ],
      })

      expect(result).toEqual({ reminders: [], keysToRecord: [] })
    })

    test('走行距離・期間どちらの間隔もない項目は知らせない', () => {
      const result = evaluate({
        currentMileage: 50000,
        items: [lightItem],
        maintenanceLogs: [
          logOf('log-light', '2020-01-10T00:00:00.000Z', 10000, ['LIGHT']),
        ],
      })

      expect(result).toEqual({ reminders: [], keysToRecord: [] })
    })

    test('通知オフの項目は超過していても知らせない', () => {
      const result = evaluate({
        currentMileage: 50000,
        items: [{ ...driveChainItem, isEnabled: false }],
        maintenanceLogs: [
          logOf('log-chain', '2026-01-10T00:00:00.000Z', 10000, [
            'DRIVE_CHAIN',
          ]),
        ],
      })

      expect(result).toEqual({ reminders: [], keysToRecord: [] })
    })
  })

  describe('送った記録', () => {
    const maintenanceLogs = [
      logOf('log-chain', '2026-01-10T00:00:00.000Z', 10000, ['DRIVE_CHAIN']),
    ]

    test('同じ周期で UPCOMING を送っていれば、UPCOMING は知らせない', () => {
      const result = evaluate({
        currentMileage: 29680,
        items: [driveChainItem],
        maintenanceLogs,
        sentKeys: [
          {
            type: 'DRIVE_CHAIN',
            maintenanceId: 'log-chain',
            stage: 'UPCOMING',
          },
        ],
      })

      expect(result).toEqual({ reminders: [], keysToRecord: [] })
    })

    test('前の周期で送った記録は、新しい周期の通知を妨げない', () => {
      const result = evaluate({
        currentMileage: 29680,
        items: [driveChainItem],
        maintenanceLogs: [
          logOf('log-old', '2024-01-10T00:00:00.000Z', 0, ['DRIVE_CHAIN']),
          ...maintenanceLogs,
        ],
        sentKeys: [
          { type: 'DRIVE_CHAIN', maintenanceId: 'log-old', stage: 'UPCOMING' },
          { type: 'DRIVE_CHAIN', maintenanceId: 'log-old', stage: 'OVERDUE' },
        ],
      })

      expect(result.reminders).toHaveLength(1)
      expect(result.reminders[0]).toMatchObject({
        stage: 'UPCOMING',
        maintenanceId: 'log-chain',
      })
    })

    test('別の種別で送った記録は、この種別の通知を妨げない', () => {
      const result = evaluate({
        currentMileage: 29680,
        items: [driveChainItem],
        maintenanceLogs,
        sentKeys: [
          { type: 'ENGINE_OIL', maintenanceId: 'log-chain', stage: 'UPCOMING' },
        ],
      })

      expect(result.reminders).toHaveLength(1)
    })

    test('OVERDUE を知らせるとき、UPCOMING を送っていなければ UPCOMING のキーも記録する', () => {
      const result = evaluate({
        currentMileage: 30180,
        items: [driveChainItem],
        maintenanceLogs,
      })

      expect(result.reminders.map((r) => r.stage)).toEqual(['OVERDUE'])
      expect(result.keysToRecord).toEqual([
        { type: 'DRIVE_CHAIN', maintenanceId: 'log-chain', stage: 'OVERDUE' },
        { type: 'DRIVE_CHAIN', maintenanceId: 'log-chain', stage: 'UPCOMING' },
      ])
    })

    test('UPCOMING を送ったあとに超過したら OVERDUE を知らせ、OVERDUE のキーだけを記録する', () => {
      const result = evaluate({
        currentMileage: 30180,
        items: [driveChainItem],
        maintenanceLogs,
        sentKeys: [
          {
            type: 'DRIVE_CHAIN',
            maintenanceId: 'log-chain',
            stage: 'UPCOMING',
          },
        ],
      })

      expect(result.reminders.map((r) => r.stage)).toEqual(['OVERDUE'])
      expect(result.keysToRecord).toEqual([
        { type: 'DRIVE_CHAIN', maintenanceId: 'log-chain', stage: 'OVERDUE' },
      ])
    })

    test('同じ周期で OVERDUE を送っていれば、OVERDUE は知らせない', () => {
      const result = evaluate({
        currentMileage: 30180,
        items: [driveChainItem],
        maintenanceLogs,
        sentKeys: [
          { type: 'DRIVE_CHAIN', maintenanceId: 'log-chain', stage: 'OVERDUE' },
          {
            type: 'DRIVE_CHAIN',
            maintenanceId: 'log-chain',
            stage: 'UPCOMING',
          },
        ],
      })

      expect(result).toEqual({ reminders: [], keysToRecord: [] })
    })

    test('OVERDUE のキーだけがある周期は、値が UPCOMING の条件に戻っても知らせない', () => {
      const result = evaluate({
        currentMileage: 29680,
        items: [driveChainItem],
        maintenanceLogs,
        sentKeys: [
          { type: 'DRIVE_CHAIN', maintenanceId: 'log-chain', stage: 'OVERDUE' },
        ],
      })

      expect(result).toEqual({ reminders: [], keysToRecord: [] })
    })
  })

  describe('前回の記録の選び方', () => {
    test('実施日時が最も新しい記録を周期の起点にする', () => {
      const result = evaluate({
        currentMileage: 29680,
        items: [driveChainItem],
        maintenanceLogs: [
          logOf('log-new', '2026-01-10T00:00:00.000Z', 10000, ['DRIVE_CHAIN']),
          logOf('log-old', '2025-12-01T00:00:00.000Z', 10100, ['DRIVE_CHAIN']),
        ],
      })

      expect(result.reminders[0]).toMatchObject({
        maintenanceId: 'log-new',
        dueMileage: 30000,
      })
    })

    test('実施日時が同じ記録は、走行距離が大きい方を周期の起点にする', () => {
      const result = evaluate({
        currentMileage: 29680,
        items: [driveChainItem],
        maintenanceLogs: [
          logOf('log-small', '2026-01-10T00:00:00.000Z', 9900, ['DRIVE_CHAIN']),
          logOf('log-large', '2026-01-10T00:00:00.000Z', 10000, [
            'DRIVE_CHAIN',
          ]),
        ],
      })

      expect(result.reminders[0]).toMatchObject({
        maintenanceId: 'log-large',
        dueMileage: 30000,
        remainingMileage: 320,
      })
    })

    test('複数の種別を含む記録は、それぞれの種別の起点になる', () => {
      const result = evaluate({
        currentMileage: 29680,
        items: [driveChainItem, engineOilItem],
        maintenanceLogs: [
          logOf('log-both', '2026-01-10T00:00:00.000Z', 10000, [
            'DRIVE_CHAIN',
            'ENGINE_OIL',
          ]),
        ],
      })

      expect(
        result.reminders.map((r) => [r.type, r.stage, r.maintenanceId])
      ).toEqual([
        ['DRIVE_CHAIN', 'UPCOMING', 'log-both'],
        ['ENGINE_OIL', 'OVERDUE', 'log-both'],
      ])
    })
  })

  describe('JST の暦日', () => {
    test('残り日数は JST の暦日の差で数え、時刻は見ない', () => {
      // now: JST 2026-12-14 00:30（UTC では 12/13）
      // 次の点検: JST 2026-06-24 23:00 + 6か月 → JST 2026-12-24 23:00
      const result = evaluate({
        now: new Date('2026-12-13T15:30:00.000Z'),
        items: [brakeFluidItem],
        maintenanceLogs: [
          logOf('log-brake', '2026-06-24T14:00:00.000Z', 9000, ['BRAKE_FLUID']),
        ],
      })

      expect(result.reminders[0]).toMatchObject({
        dueDate: new Date('2026-12-24T14:00:00.000Z'),
        remainingDays: 10, // JST 12/14 → 12/24
      })
    })

    test('JST で点検の日になった時点で OVERDUE になる', () => {
      // 次の点検: JST 2026-06-14 00:00 + 6か月 → JST 2026-12-14 00:00
      const maintenanceLogs = [
        logOf('log-brake', '2026-06-13T15:00:00.000Z', 9000, ['BRAKE_FLUID']),
      ]

      const before = evaluate({
        now: new Date('2026-12-13T14:59:00.000Z'), // JST 12/13 23:59
        items: [brakeFluidItem],
        maintenanceLogs,
      })
      const after = evaluate({
        now: new Date('2026-12-13T15:30:00.000Z'), // JST 12/14 00:30
        items: [brakeFluidItem],
        maintenanceLogs,
      })

      expect(before.reminders[0]).toMatchObject({
        stage: 'UPCOMING',
        remainingDays: 1,
      })
      expect(after.reminders[0]).toMatchObject({
        stage: 'OVERDUE',
        remainingDays: 0,
      })
    })
  })

  test('知らせる項目は items の並び順で返す', () => {
    const result = evaluate({
      currentMileage: 29680,
      items: [brakeFluidItem, driveChainItem, lightItem, engineOilItem],
      maintenanceLogs: [
        logOf('log-oil', '2026-01-10T00:00:00.000Z', 26000, ['ENGINE_OIL']),
        logOf('log-chain', '2026-01-10T00:00:00.000Z', 10000, ['DRIVE_CHAIN']),
        logOf('log-brake', '2026-06-24T00:00:00.000Z', 9000, ['BRAKE_FLUID']),
      ],
    })

    expect(result.reminders.map((r) => [r.type, r.stage])).toEqual([
      ['BRAKE_FLUID', 'UPCOMING'],
      ['DRIVE_CHAIN', 'UPCOMING'],
      ['ENGINE_OIL', 'OVERDUE'],
    ])
    expect(result.keysToRecord).toEqual([
      { type: 'BRAKE_FLUID', maintenanceId: 'log-brake', stage: 'UPCOMING' },
      { type: 'DRIVE_CHAIN', maintenanceId: 'log-chain', stage: 'UPCOMING' },
      { type: 'ENGINE_OIL', maintenanceId: 'log-oil', stage: 'OVERDUE' },
      { type: 'ENGINE_OIL', maintenanceId: 'log-oil', stage: 'UPCOMING' },
    ])
  })
})
