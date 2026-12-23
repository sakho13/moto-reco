import { beforeEach, describe, expect, test, vi } from 'vitest'
import {
  ApiV1Error,
  type INotificationSettingRepository,
  NotificationSettingEntity,
  UserEntity,
} from '@repo/shared-domain'
import {
  createUserId,
  DEFAULT_NOTIFICATION_SETTING,
  type NotificationSetting,
  type UserPlan,
} from '@repo/shared-types'
import { NotificationSettingService } from '@/lib/api/server/services/NotificationSettingService'

const userId = createUserId('user-1')

const buildUserEntity = (
  role: 'USER' | 'ADMIN' | 'GUEST' = 'USER',
  plan: UserPlan | null = 'FREE'
) =>
  new UserEntity(
    {
      id: userId,
      name: 'Test User',
      role,
      status: 'ACTIVE',
      notificationEmail: null,
      isProfilePublic: true,
    },
    plan
  )

const setting: NotificationSetting = {
  maintenanceReminder: {
    inApp: false,
    email: true,
    mileageBefore: 1000,
    daysBefore: 30,
  },
  insuranceReminder: {
    inApp: true,
    email: false,
    daysBefore: 60,
  },
}

describe('NotificationSettingService', () => {
  let repository: INotificationSettingRepository
  let service: NotificationSettingService

  beforeEach(() => {
    repository = {
      findByUserId: vi.fn().mockResolvedValue(null),
      upsert: vi.fn(async (entity: NotificationSettingEntity) => entity),
      stopMaintenanceReminderEmail: vi.fn(),
      stopInsuranceReminderEmail: vi.fn(),
    }

    service = new NotificationSettingService(repository)
  })

  describe('getNotificationSetting', () => {
    test('保存していない場合は既定値を返す', async () => {
      const result = await service.getNotificationSetting(userId)

      expect(repository.findByUserId).toHaveBeenCalledWith(userId)
      expect(result).toEqual(DEFAULT_NOTIFICATION_SETTING)
    })

    test('保存済みの場合はその値を返す', async () => {
      vi.mocked(repository.findByUserId).mockResolvedValue(
        new NotificationSettingEntity({ userId, ...setting })
      )

      const result = await service.getNotificationSetting(userId)

      expect(result).toEqual(setting)
    })
  })

  describe('updateNotificationSetting', () => {
    test('ゲストはFORBIDDENを投げ、保存しない', async () => {
      const error = await service
        .updateNotificationSetting({
          user: buildUserEntity('GUEST', null),
          notificationSetting: setting,
        })
        .catch((e: unknown) => e)

      expect(error).toBeInstanceOf(ApiV1Error)
      expect(error).toMatchObject({
        errorCode: 'FORBIDDEN',
        message: '通知は本登録すると利用できます',
      })
      expect(repository.upsert).not.toHaveBeenCalled()
    })

    test.each([
      ['USER / FREE', 'USER', 'FREE'],
      ['USER / PREMIUM', 'USER', 'PREMIUM'],
      ['ADMIN', 'ADMIN', null],
    ] as const)(
      '%s は保存して、保存後の設定を返す',
      async (_label, role, plan) => {
        const result = await service.updateNotificationSetting({
          user: buildUserEntity(role, plan),
          notificationSetting: setting,
        })

        expect(repository.upsert).toHaveBeenCalledOnce()
        const saved = vi.mocked(repository.upsert).mock.calls[0]![0]
        expect(saved.userId).toBe(userId)
        expect(saved.toJson()).toEqual(setting)
        expect(result).toEqual(setting)
      }
    )

    test('指定しなかった種類は、保存済みの値のまま保存する', async () => {
      vi.mocked(repository.findByUserId).mockResolvedValue(
        new NotificationSettingEntity({ userId, ...setting })
      )

      const result = await service.updateNotificationSetting({
        user: buildUserEntity(),
        notificationSetting: {
          insuranceReminder: { inApp: false, email: false, daysBefore: 7 },
        },
      })

      expect(result).toEqual({
        maintenanceReminder: setting.maintenanceReminder,
        insuranceReminder: { inApp: false, email: false, daysBefore: 7 },
      })
    })

    test('保存していなければ、指定しなかった種類は既定値で保存する', async () => {
      const result = await service.updateNotificationSetting({
        user: buildUserEntity(),
        notificationSetting: {
          maintenanceReminder: setting.maintenanceReminder,
        },
      })

      expect(result).toEqual({
        maintenanceReminder: setting.maintenanceReminder,
        insuranceReminder: DEFAULT_NOTIFICATION_SETTING.insuranceReminder,
      })
    })

    test('値が不正な場合はINVALID_REQUESTを投げ、保存しない', async () => {
      await expect(
        service.updateNotificationSetting({
          user: buildUserEntity(),
          notificationSetting: {
            maintenanceReminder: {
              ...setting.maintenanceReminder,
              daysBefore: 0,
            },
          },
        })
      ).rejects.toMatchObject({ errorCode: 'INVALID_REQUEST' })
      expect(repository.upsert).not.toHaveBeenCalled()
    })
  })
})
