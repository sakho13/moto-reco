import { describe, expect, test } from 'vitest'
import { ApiV1Error, NotificationSettingEntity } from '@repo/shared-domain'
import { createUserId, DEFAULT_NOTIFICATION_SETTING } from '@repo/shared-types'

const userId = createUserId('user-1')

const build = (
  mileageBefore: number,
  daysBefore: number,
  insuranceDaysBefore = 30
) =>
  new NotificationSettingEntity({
    userId,
    maintenanceReminder: {
      inApp: true,
      email: false,
      mileageBefore,
      daysBefore,
    },
    insuranceReminder: {
      inApp: false,
      email: true,
      daysBefore: insuranceDaysBefore,
    },
  })

describe('NotificationSettingEntity', () => {
  test('1以上の整数を受け付け、toJson で userId を含まない設定を返す', () => {
    const entity = build(1000, 30)

    expect(entity.userId).toBe(userId)
    expect(entity.maintenanceReminder).toEqual({
      inApp: true,
      email: false,
      mileageBefore: 1000,
      daysBefore: 30,
    })
    expect(entity.insuranceReminder).toEqual({
      inApp: false,
      email: true,
      daysBefore: 30,
    })
    expect(entity.toJson()).toEqual({
      maintenanceReminder: {
        inApp: true,
        email: false,
        mileageBefore: 1000,
        daysBefore: 30,
      },
      insuranceReminder: { inApp: false, email: true, daysBefore: 30 },
    })
  })

  test.each([0, -1, 1.5, Number.NaN])(
    '保険の満了の何日前が %s の場合は例外を投げる',
    (value) => {
      expect(() => build(500, 14, value)).toThrow(ApiV1Error)
    }
  )

  test('withChanges は指定した種類だけを差し替え、もとのエンティティは変えない', () => {
    const entity = build(1000, 30)

    const changed = entity.withChanges({
      insuranceReminder: { inApp: true, email: true, daysBefore: 60 },
    })

    expect(changed.userId).toBe(userId)
    expect(changed.maintenanceReminder).toEqual(entity.maintenanceReminder)
    expect(changed.insuranceReminder).toEqual({
      inApp: true,
      email: true,
      daysBefore: 60,
    })
    expect(entity.insuranceReminder.daysBefore).toBe(30)
  })

  test('withChanges でも値を検証する', () => {
    expect(() =>
      build(1000, 30).withChanges({
        insuranceReminder: { inApp: true, email: true, daysBefore: 0 },
      })
    ).toThrow(ApiV1Error)
  })

  test.each([0, -100, 100.5, Number.NaN])(
    '何km前が %s の場合は例外を投げる',
    (value) => {
      expect(() => build(value, 14)).toThrow(ApiV1Error)
    }
  )

  test.each([0, -1, 1.5, Number.NaN])(
    '何日前が %s の場合は例外を投げる',
    (value) => {
      expect(() => build(500, value)).toThrow(ApiV1Error)
    }
  )

  test('createDefault は既定値の設定を生成する', () => {
    const entity = NotificationSettingEntity.createDefault(userId)

    expect(entity.userId).toBe(userId)
    expect(entity.toJson()).toEqual(DEFAULT_NOTIFICATION_SETTING)
  })

  test('取得した値を書き換えても既定値とエンティティは変わらない', () => {
    const entity = NotificationSettingEntity.createDefault(userId)

    entity.toJson().maintenanceReminder.mileageBefore = 9999
    entity.maintenanceReminder.daysBefore = 99

    expect(entity.maintenanceReminder.mileageBefore).toBe(
      DEFAULT_NOTIFICATION_SETTING.maintenanceReminder.mileageBefore
    )
    expect(entity.maintenanceReminder.daysBefore).toBe(
      DEFAULT_NOTIFICATION_SETTING.maintenanceReminder.daysBefore
    )
    expect(DEFAULT_NOTIFICATION_SETTING.maintenanceReminder).toEqual({
      inApp: true,
      email: true,
      mileageBefore: 500,
      daysBefore: 14,
    })
  })
})
