import { describe, expect, test } from 'vitest'
import { ApiV1Error, NotificationSettingEntity } from '@repo/shared-domain'
import { createUserId, DEFAULT_NOTIFICATION_SETTING } from '@repo/shared-types'

const userId = createUserId('user-1')

const build = (mileageBefore: number, daysBefore: number) =>
  new NotificationSettingEntity({
    userId,
    maintenanceReminder: {
      inApp: true,
      email: false,
      mileageBefore,
      daysBefore,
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
    expect(entity.toJson()).toEqual({
      maintenanceReminder: {
        inApp: true,
        email: false,
        mileageBefore: 1000,
        daysBefore: 30,
      },
    })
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
