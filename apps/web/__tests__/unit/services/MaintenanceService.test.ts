import { beforeEach, describe, expect, test, vi } from 'vitest'
import {
  ApiV1Error,
  type IMaintenanceSettingRepository,
  type IMyUserBikeRepository,
  MaintenanceSettingEntity,
  type MyUserBikeEntity,
  UserEntity,
} from '@repo/shared-domain'
import {
  createMyUserBikeId,
  createUserId,
  MAINTENANCE_ITEMS_MASTER,
} from '@repo/shared-types'
import { MaintenanceService } from '@/lib/api/server/services/MaintenanceService'

const myUserBikeId = createMyUserBikeId('bike-1')
const userId = createUserId('user-1')

const buildUserEntity = (role: 'USER' | 'ADMIN' | 'GUEST' = 'USER') =>
  new UserEntity(
    {
      id: userId,
      name: 'Test User',
      role,
      status: 'ACTIVE',
      notificationEmail: null,
      isProfilePublic: true,
    },
    'FREE'
  )

const params = {
  myUserBikeId,
  type: 'ENGINE_OIL' as const,
  recommendedMileageInterval: 5000,
  recommendedPeriodMonths: null,
  isEnabled: true,
}

describe('MaintenanceService', () => {
  let myUserBikeRepository: IMyUserBikeRepository
  let settingRepository: IMaintenanceSettingRepository
  let service: MaintenanceService

  beforeEach(() => {
    myUserBikeRepository = {
      findMyUserBikeById: vi.fn().mockResolvedValue({
        userBikeId: 'ub-1',
      } as unknown as MyUserBikeEntity),
    } as unknown as IMyUserBikeRepository

    settingRepository = {
      findMaintenanceSettings: vi.fn().mockResolvedValue([]),
      upsertMaintenanceSetting: vi.fn(),
      deleteMaintenanceSetting: vi.fn(),
    }

    service = new MaintenanceService(myUserBikeRepository, settingRepository)
  })

  describe('getMaintenanceItems', () => {
    test('バイクが見つからない場合はNOT_FOUNDを投げる', async () => {
      vi.mocked(myUserBikeRepository.findMyUserBikeById).mockResolvedValue(null)

      await expect(
        service.getMaintenanceItems(myUserBikeId, userId)
      ).rejects.toMatchObject({ errorCode: 'NOT_FOUND' })
      expect(settingRepository.findMaintenanceSettings).not.toHaveBeenCalled()
    })

    test('設定を反映し、IDを {userBikeId}_{type} で付与する', async () => {
      vi.mocked(settingRepository.findMaintenanceSettings).mockResolvedValue([
        new MaintenanceSettingEntity({
          myUserBikeId,
          type: 'ENGINE_OIL',
          recommendedMileageInterval: 5000,
          recommendedPeriodMonths: null,
          isEnabled: false,
        }),
      ])

      const items = await service.getMaintenanceItems(myUserBikeId, userId)

      expect(items).toHaveLength(MAINTENANCE_ITEMS_MASTER.length)
      const engineOil = items.find((i) => i.type === 'ENGINE_OIL')!
      expect(engineOil.id).toBe('ub-1_ENGINE_OIL')
      expect(engineOil.recommendedMileageInterval).toBe(5000)
      expect(engineOil.isEnabled).toBe(false)
      expect(engineOil.isCustomized).toBe(true)
    })
  })

  describe('updateMaintenanceSetting', () => {
    test('ゲストはFORBIDDENを投げ、保存しない', async () => {
      const error = await service
        .updateMaintenanceSetting({ ...params, user: buildUserEntity('GUEST') })
        .catch((e: unknown) => e)

      expect(error).toBeInstanceOf(ApiV1Error)
      expect(error).toMatchObject({
        errorCode: 'FORBIDDEN',
        message: '点検間隔の設定は本登録すると利用できます',
      })
      expect(settingRepository.upsertMaintenanceSetting).not.toHaveBeenCalled()
    })

    test('持ち主でない場合はNOT_FOUNDを投げ、保存しない', async () => {
      vi.mocked(myUserBikeRepository.findMyUserBikeById).mockResolvedValue(null)

      await expect(
        service.updateMaintenanceSetting({ ...params, user: buildUserEntity() })
      ).rejects.toMatchObject({ errorCode: 'NOT_FOUND' })
      expect(settingRepository.upsertMaintenanceSetting).not.toHaveBeenCalled()
    })

    test('保存して、反映後の項目を返す', async () => {
      vi.mocked(settingRepository.findMaintenanceSettings).mockResolvedValue([
        new MaintenanceSettingEntity({
          myUserBikeId,
          type: 'ENGINE_OIL',
          recommendedMileageInterval: 5000,
          recommendedPeriodMonths: null,
          isEnabled: true,
        }),
      ])

      const item = await service.updateMaintenanceSetting({
        ...params,
        user: buildUserEntity(),
      })

      expect(settingRepository.upsertMaintenanceSetting).toHaveBeenCalledOnce()
      expect(item.type).toBe('ENGINE_OIL')
      expect(item.recommendedMileageInterval).toBe(5000)
      expect(item.recommendedPeriodMonths).toBeNull()
      expect(item.isCustomized).toBe(true)
    })
  })

  describe('resetMaintenanceSetting', () => {
    test('ゲストはFORBIDDENを投げ、削除しない', async () => {
      await expect(
        service.resetMaintenanceSetting({
          myUserBikeId,
          type: 'ENGINE_OIL',
          user: buildUserEntity('GUEST'),
        })
      ).rejects.toMatchObject({ errorCode: 'FORBIDDEN' })
      expect(settingRepository.deleteMaintenanceSetting).not.toHaveBeenCalled()
    })

    test('持ち主でない場合はNOT_FOUNDを投げ、削除しない', async () => {
      vi.mocked(myUserBikeRepository.findMyUserBikeById).mockResolvedValue(null)

      await expect(
        service.resetMaintenanceSetting({
          myUserBikeId,
          type: 'ENGINE_OIL',
          user: buildUserEntity(),
        })
      ).rejects.toMatchObject({ errorCode: 'NOT_FOUND' })
      expect(settingRepository.deleteMaintenanceSetting).not.toHaveBeenCalled()
    })

    test('削除して、既定に戻った項目を返す', async () => {
      const item = await service.resetMaintenanceSetting({
        myUserBikeId,
        type: 'ENGINE_OIL',
        user: buildUserEntity(),
      })

      expect(settingRepository.deleteMaintenanceSetting).toHaveBeenCalledWith(
        myUserBikeId,
        'ENGINE_OIL'
      )
      expect(item.isCustomized).toBe(false)
      expect(item.recommendedMileageInterval).toBe(3000)
    })
  })
})
