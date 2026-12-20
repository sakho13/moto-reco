import { beforeEach, describe, expect, test, vi } from 'vitest'
import type {
  MaintenanceReminderEvaluationInput,
  MaintenanceReminderEvaluationResult,
  MaintenanceReminderEvaluationService,
  MaintenanceReminderMessageFormatter,
  MaintenanceReminderSentKey,
} from '@repo/shared-domain'
import {
  createMyUserBikeId,
  createUserId,
  type MaintenanceReminderItem,
} from '@repo/shared-types'
import type {
  IMaintenanceReminderRepository,
  IMaintenanceReminderWriter,
  MaintenanceReminderNotificationInput,
  MaintenanceReminderRecordInput,
  MaintenanceReminderTargetBike,
  MaintenanceReminderTargetUser,
} from '@/lib/api/server/interfaces/IMaintenanceReminderRepository'
import {
  MaintenanceReminderBatchService,
  type MaintenanceReminderEmailSender,
} from '@/lib/api/server/services/MaintenanceReminderBatchService'

const NOW = new Date('2026-12-13T23:00:00.000Z')

const buildUser = (
  id: string,
  overrides: Partial<MaintenanceReminderTargetUser> = {}
): MaintenanceReminderTargetUser => ({
  userId: createUserId(id),
  name: `ユーザー${id}`,
  notificationEmail: `${id}@example.com`,
  setting: { inApp: true, email: true, mileageBefore: 500, daysBefore: 14 },
  ...overrides,
})

/** 判定のスタブはバイクの整備記録（先頭）の ID で結果を引く */
const buildBike = (
  userId: string,
  id: string,
  overrides: Partial<MaintenanceReminderTargetBike> = {}
): MaintenanceReminderTargetBike => ({
  userId: createUserId(userId),
  myUserBikeId: createMyUserBikeId(id),
  nickname: `${id}号`,
  manufacturerName: 'ホンダ',
  modelName: 'CB400SF',
  currentMileage: 12000,
  maintenanceSettings: [],
  maintenanceLogs: [
    {
      id: `log-${id}`,
      performedAt: new Date('2026-06-01T00:00:00.000Z'),
      mileage: 9500,
      types: ['ENGINE_OIL'],
    },
  ],
  sentKeys: [],
  ...overrides,
})

const buildItem = (
  overrides: Partial<MaintenanceReminderItem> = {}
): MaintenanceReminderItem => ({
  type: 'ENGINE_OIL',
  typeName: 'エンジンオイル',
  stage: 'UPCOMING',
  maintenanceId: 'log-bike-1',
  dueMileage: 12500,
  remainingMileage: 500,
  dueDate: null,
  remainingDays: null,
  ...overrides,
})

const keyOf = (item: MaintenanceReminderItem): MaintenanceReminderSentKey => ({
  type: item.type,
  maintenanceId: item.maintenanceId,
  stage: item.stage,
})

const recordKey = (record: MaintenanceReminderRecordInput) =>
  `${record.myUserBikeId}:${record.type}:${record.maintenanceId}:${record.stage}`

/**
 * ユニーク制約で重複を飛ばす振る舞いを真似たリポジトリ
 */
const createFakeRepository = (
  users: MaintenanceReminderTargetUser[],
  bikes: MaintenanceReminderTargetBike[]
) => {
  const storedKeys = new Set<string>()
  const notifications: MaintenanceReminderNotificationInput[] = []
  let reminderSeq = 0

  const writer = {
    insertReminders: vi.fn(
      async (records: readonly MaintenanceReminderRecordInput[]) =>
        records
          .filter((record) => !storedKeys.has(recordKey(record)))
          .map((record) => {
            storedKeys.add(recordKey(record))
            reminderSeq += 1
            return { ...record, id: `reminder-${reminderSeq}` }
          })
    ),
    createNotification: vi.fn(
      async (input: MaintenanceReminderNotificationInput) => {
        notifications.push(input)
        return `notification-${notifications.length}`
      }
    ),
    linkNotification: vi.fn(async () => {}),
  } satisfies IMaintenanceReminderWriter

  const transactionSpy = vi.fn()
  const repository = {
    findTargetUsers: vi.fn(async (afterUserId: string | null, limit: number) =>
      users
        .filter((user) => afterUserId === null || user.userId > afterUserId)
        .sort((a, b) => a.userId.localeCompare(b.userId))
        .slice(0, limit)
    ),
    findOwnedBikes: vi.fn(async (userIds: readonly string[]) =>
      bikes.filter((bike) => userIds.includes(bike.userId))
    ),
    transaction: async <T>(
      fn: (writer: IMaintenanceReminderWriter) => Promise<T>
    ): Promise<T> => {
      transactionSpy()
      const snapshot = new Set(storedKeys)
      const notificationCount = notifications.length
      try {
        return await fn(writer)
      } catch (error) {
        storedKeys.clear()
        snapshot.forEach((key) => {
          storedKeys.add(key)
        })
        notifications.length = notificationCount
        throw error
      }
    },
    markEmailSent: vi.fn(async () => {}),
  } satisfies IMaintenanceReminderRepository

  return { repository, writer, transactionSpy, storedKeys, notifications }
}

describe('MaintenanceReminderBatchService.run()', () => {
  let evaluationByLogId: Map<string, MaintenanceReminderEvaluationResult>
  let evaluationService: MaintenanceReminderEvaluationService
  let formatter: MaintenanceReminderMessageFormatter
  let emailSender: MaintenanceReminderEmailSender & {
    sendByType: ReturnType<typeof vi.fn>
  }

  const setEvaluation = (
    bikeId: string,
    reminders: MaintenanceReminderItem[],
    extraKeys: MaintenanceReminderSentKey[] = []
  ) => {
    evaluationByLogId.set(`log-${bikeId}`, {
      reminders,
      keysToRecord: [...extraKeys, ...reminders.map(keyOf)],
    })
  }

  const buildService = (repository: IMaintenanceReminderRepository) =>
    new MaintenanceReminderBatchService(
      repository,
      emailSender,
      { issue: (userId) => `token-${userId}` },
      evaluationService,
      formatter
    )

  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    evaluationByLogId = new Map()
    evaluationService = {
      evaluate: vi.fn(
        (input: MaintenanceReminderEvaluationInput) =>
          evaluationByLogId.get(input.maintenanceLogs[0]?.id ?? '') ?? {
            reminders: [],
            keysToRecord: [],
          }
      ),
    } as unknown as MaintenanceReminderEvaluationService
    formatter = {
      title: vi.fn(
        (bikeName: string, items: readonly MaintenanceReminderItem[]) =>
          `${bikeName}の点検 ${items.length}件`
      ),
      body: vi.fn(
        (items: readonly MaintenanceReminderItem[], currentMileage: number) =>
          `${items.map((item) => item.typeName).join('・')}（${currentMileage}km）`
      ),
      detail: vi.fn(
        (item: MaintenanceReminderItem) => `あと ${item.remainingMileage}km`
      ),
      includesMileage: vi.fn((items: readonly MaintenanceReminderItem[]) =>
        items.some((item) => item.dueMileage !== null)
      ),
    } as unknown as MaintenanceReminderMessageFormatter
    emailSender = { sendByType: vi.fn().mockResolvedValue(undefined) }
  })

  describe('mode: notify', () => {
    test('知らせる項目があるバイクにだけアプリ内通知を作り、ユーザーに1通メールを送る', async () => {
      const users = [buildUser('user-1')]
      const bikes = [
        buildBike('user-1', 'bike-1'),
        buildBike('user-1', 'bike-2', { nickname: null }),
        buildBike('user-1', 'bike-3'),
      ]
      const oil = buildItem({ stage: 'OVERDUE', remainingMileage: -100 })
      setEvaluation('bike-1', [oil], [keyOf({ ...oil, stage: 'UPCOMING' })])
      const brake = buildItem({
        type: 'BRAKE_FLUID',
        typeName: 'ブレーキフルード',
        maintenanceId: 'log-bike-2',
      })
      setEvaluation('bike-2', [brake])
      const { repository, writer, notifications } = createFakeRepository(
        users,
        bikes
      )

      const result = await buildService(repository).run({
        now: NOW,
        mode: 'notify',
      })

      expect(result).toEqual({
        mode: 'notify',
        processedUserCount: 1,
        processedBikeCount: 3,
        recordedKeyCount: 3,
        createdNotificationCount: 2,
        sentEmailCount: 1,
        failedUserIds: [],
        emailFailedUserIds: [],
      })
      expect(writer.insertReminders).toHaveBeenCalledTimes(1)
      expect(notifications).toEqual([
        {
          userId: 'user-1',
          title: 'bike-1号の点検 1件',
          body: 'エンジンオイル（12000km）',
          metadata: {
            myUserBikeId: 'bike-1',
            items: [{ type: 'ENGINE_OIL', stage: 'OVERDUE' }],
          },
        },
        {
          userId: 'user-1',
          title: 'ホンダ CB400SFの点検 1件',
          body: 'ブレーキフルード（12000km）',
          metadata: {
            myUserBikeId: 'bike-2',
            items: [{ type: 'BRAKE_FLUID', stage: 'UPCOMING' }],
          },
        },
      ])
      expect(writer.linkNotification).toHaveBeenNthCalledWith(
        1,
        ['reminder-1', 'reminder-2'],
        'notification-1'
      )
      expect(writer.linkNotification).toHaveBeenNthCalledWith(
        2,
        ['reminder-3'],
        'notification-2'
      )
      expect(emailSender.sendByType).toHaveBeenCalledTimes(1)
      expect(emailSender.sendByType).toHaveBeenCalledWith(
        'MAINTENANCE_REMINDER',
        {
          to: 'user-1@example.com',
          userName: 'ユーザーuser-1',
          unsubscribeToken: 'token-user-1',
          bikes: [
            {
              myUserBikeId: 'bike-1',
              bikeName: 'bike-1号',
              currentMileage: 12000,
              items: [
                {
                  typeName: 'エンジンオイル',
                  stage: 'OVERDUE',
                  detail: 'あと -100km',
                },
              ],
            },
            {
              myUserBikeId: 'bike-2',
              bikeName: 'ホンダ CB400SF',
              currentMileage: 12000,
              items: [
                {
                  typeName: 'ブレーキフルード',
                  stage: 'UPCOMING',
                  detail: 'あと 500km',
                },
              ],
            },
          ],
        }
      )
      expect(repository.markEmailSent).toHaveBeenCalledWith(
        ['reminder-1', 'reminder-2', 'reminder-3'],
        expect.any(Date)
      )
    })

    test('判定にはユーザーの何km前・何日前と、送った記録・基準時刻を渡す', async () => {
      const users = [
        buildUser('user-1', {
          setting: {
            inApp: true,
            email: false,
            mileageBefore: 300,
            daysBefore: 7,
          },
        }),
      ]
      const sentKeys: MaintenanceReminderSentKey[] = [
        { type: 'ENGINE_OIL', maintenanceId: 'log-bike-1', stage: 'UPCOMING' },
      ]
      const bikes = [buildBike('user-1', 'bike-1', { sentKeys })]
      const { repository } = createFakeRepository(users, bikes)

      await buildService(repository).run({ now: NOW, mode: 'notify' })

      expect(evaluationService.evaluate).toHaveBeenCalledWith(
        expect.objectContaining({
          now: NOW,
          currentMileage: 12000,
          mileageBefore: 300,
          daysBefore: 7,
          sentKeys,
          maintenanceLogs: bikes[0]!.maintenanceLogs,
        })
      )
    })

    test('記録するキーがないユーザーはトランザクションを開かない', async () => {
      const users = [buildUser('user-1')]
      const bikes = [buildBike('user-1', 'bike-1')]
      const { repository, transactionSpy } = createFakeRepository(users, bikes)

      const result = await buildService(repository).run({
        now: NOW,
        mode: 'notify',
      })

      expect(transactionSpy).not.toHaveBeenCalled()
      expect(emailSender.sendByType).not.toHaveBeenCalled()
      expect(result.processedUserCount).toBe(1)
      expect(result.processedBikeCount).toBe(1)
    })

    test('2回目の実行では記録が入らず、通知もメールも増えない', async () => {
      const users = [buildUser('user-1')]
      const bikes = [buildBike('user-1', 'bike-1')]
      setEvaluation('bike-1', [buildItem()])
      const { repository, notifications } = createFakeRepository(users, bikes)
      const service = buildService(repository)

      const first = await service.run({ now: NOW, mode: 'notify' })
      const second = await service.run({ now: NOW, mode: 'notify' })

      expect(first.createdNotificationCount).toBe(1)
      expect(first.sentEmailCount).toBe(1)
      expect(second).toMatchObject({
        processedUserCount: 1,
        recordedKeyCount: 0,
        createdNotificationCount: 0,
        sentEmailCount: 0,
      })
      expect(notifications).toHaveLength(1)
      expect(emailSender.sendByType).toHaveBeenCalledTimes(1)
    })

    test('実際に入った行の項目だけを知らせる', async () => {
      const users = [buildUser('user-1')]
      const bikes = [buildBike('user-1', 'bike-1')]
      const oil = buildItem()
      const brake = buildItem({
        type: 'BRAKE_FLUID',
        typeName: 'ブレーキフルード',
      })
      setEvaluation('bike-1', [oil, brake])
      const { repository, storedKeys, notifications } = createFakeRepository(
        users,
        bikes
      )
      storedKeys.add(
        recordKey({ ...keyOf(oil), myUserBikeId: createMyUserBikeId('bike-1') })
      )

      const result = await buildService(repository).run({
        now: NOW,
        mode: 'notify',
      })

      expect(result.recordedKeyCount).toBe(1)
      expect(notifications[0]?.metadata.items).toEqual([
        { type: 'BRAKE_FLUID', stage: 'UPCOMING' },
      ])
      expect(emailSender.sendByType).toHaveBeenCalledWith(
        'MAINTENANCE_REMINDER',
        expect.objectContaining({
          bikes: [
            expect.objectContaining({
              items: [
                expect.objectContaining({ typeName: 'ブレーキフルード' }),
              ],
            }),
          ],
        })
      )
    })

    test('アプリ内がオフのユーザーは記録を入れてメールだけ送り、アプリ内通知は作らない', async () => {
      const users = [
        buildUser('user-1', {
          setting: {
            inApp: false,
            email: true,
            mileageBefore: 500,
            daysBefore: 14,
          },
        }),
      ]
      const bikes = [buildBike('user-1', 'bike-1')]
      setEvaluation('bike-1', [buildItem()])
      const { repository, writer } = createFakeRepository(users, bikes)

      const result = await buildService(repository).run({
        now: NOW,
        mode: 'notify',
      })

      expect(result).toMatchObject({
        recordedKeyCount: 1,
        createdNotificationCount: 0,
        sentEmailCount: 1,
      })
      expect(writer.createNotification).not.toHaveBeenCalled()
      expect(writer.linkNotification).not.toHaveBeenCalled()
      expect(repository.markEmailSent).toHaveBeenCalledWith(
        ['reminder-1'],
        expect.any(Date)
      )
    })

    test('期間の目安だけの項目を知らせるバイクは、メールに走行距離を渡さない', async () => {
      const users = [buildUser('user-1')]
      const bikes = [buildBike('user-1', 'bike-1')]
      setEvaluation('bike-1', [
        buildItem({
          type: 'BRAKE_FLUID',
          typeName: 'ブレーキフルード',
          dueMileage: null,
          remainingMileage: null,
          dueDate: new Date('2026-12-20T15:00:00.000Z'),
          remainingDays: 7,
        }),
      ])
      const { repository } = createFakeRepository(users, bikes)

      await buildService(repository).run({ now: NOW, mode: 'notify' })

      expect(emailSender.sendByType).toHaveBeenCalledWith(
        'MAINTENANCE_REMINDER',
        expect.objectContaining({
          bikes: [expect.objectContaining({ currentMileage: null })],
        })
      )
    })

    test('メールがオフのユーザーにはメールを送らない', async () => {
      const users = [
        buildUser('user-1', {
          setting: {
            inApp: true,
            email: false,
            mileageBefore: 500,
            daysBefore: 14,
          },
        }),
      ]
      const bikes = [buildBike('user-1', 'bike-1')]
      setEvaluation('bike-1', [buildItem()])
      const { repository } = createFakeRepository(users, bikes)

      const result = await buildService(repository).run({
        now: NOW,
        mode: 'notify',
      })

      expect(result).toMatchObject({
        createdNotificationCount: 1,
        sentEmailCount: 0,
        emailFailedUserIds: [],
      })
      expect(emailSender.sendByType).not.toHaveBeenCalled()
      expect(repository.markEmailSent).not.toHaveBeenCalled()
    })

    test('通知用メールアドレスがないユーザーにはメールを送らない', async () => {
      const users = [buildUser('user-1', { notificationEmail: null })]
      const bikes = [buildBike('user-1', 'bike-1')]
      setEvaluation('bike-1', [buildItem()])
      const { repository } = createFakeRepository(users, bikes)

      const result = await buildService(repository).run({
        now: NOW,
        mode: 'notify',
      })

      expect(result).toMatchObject({
        createdNotificationCount: 1,
        sentEmailCount: 0,
      })
      expect(emailSender.sendByType).not.toHaveBeenCalled()
    })

    test('メールの送信に失敗しても記録と通知は残り、emailFailedUserIds に数える', async () => {
      const users = [buildUser('user-1'), buildUser('user-2')]
      const bikes = [
        buildBike('user-1', 'bike-1'),
        buildBike('user-2', 'bike-2'),
      ]
      setEvaluation('bike-1', [buildItem()])
      setEvaluation('bike-2', [buildItem({ maintenanceId: 'log-bike-2' })])
      emailSender.sendByType.mockRejectedValueOnce(new Error('Resend error'))
      const { repository, storedKeys, notifications } = createFakeRepository(
        users,
        bikes
      )

      const result = await buildService(repository).run({
        now: NOW,
        mode: 'notify',
      })

      expect(result).toMatchObject({
        processedUserCount: 2,
        createdNotificationCount: 2,
        sentEmailCount: 1,
        failedUserIds: [],
        emailFailedUserIds: ['user-1'],
      })
      expect(storedKeys.size).toBe(2)
      expect(notifications).toHaveLength(2)
      expect(repository.markEmailSent).toHaveBeenCalledTimes(1)
      expect(repository.markEmailSent).toHaveBeenCalledWith(
        ['reminder-2'],
        expect.any(Date)
      )
    })

    test('1ユーザーの処理が失敗しても他のユーザーの処理は続ける', async () => {
      const users = [buildUser('user-1'), buildUser('user-2')]
      const bikes = [
        buildBike('user-1', 'bike-1'),
        buildBike('user-2', 'bike-2'),
      ]
      setEvaluation('bike-1', [buildItem()])
      setEvaluation('bike-2', [buildItem({ maintenanceId: 'log-bike-2' })])
      vi.mocked(formatter.title).mockImplementationOnce(() => {
        throw new Error('format error')
      })
      const { repository, storedKeys, notifications } = createFakeRepository(
        users,
        bikes
      )

      const result = await buildService(repository).run({
        now: NOW,
        mode: 'notify',
      })

      expect(result).toMatchObject({
        processedUserCount: 1,
        recordedKeyCount: 1,
        createdNotificationCount: 1,
        sentEmailCount: 1,
        failedUserIds: ['user-1'],
      })
      expect([...storedKeys]).toEqual(['bike-2:ENGINE_OIL:log-bike-2:UPCOMING'])
      expect(notifications.map((n) => n.userId)).toEqual(['user-2'])
    })

    test('所有中のバイクの取得に失敗したページのユーザーは失敗に数え、次のページへ進む', async () => {
      const users = Array.from({ length: 101 }, (_, i) =>
        buildUser(`user-${String(i).padStart(3, '0')}`)
      )
      const { repository } = createFakeRepository(users, [])
      repository.findOwnedBikes.mockRejectedValueOnce(new Error('DB error'))

      const result = await buildService(repository).run({
        now: NOW,
        mode: 'notify',
      })

      expect(result.failedUserIds).toHaveLength(100)
      expect(result.processedUserCount).toBe(1)
      expect(repository.findOwnedBikes).toHaveBeenCalledTimes(2)
    })
  })

  describe('届け先がないユーザー', () => {
    const unreachableUsers = () => [
      buildUser('user-1', {
        notificationEmail: null,
        setting: {
          inApp: false,
          email: true,
          mileageBefore: 500,
          daysBefore: 14,
        },
      }),
      buildUser('user-2', {
        setting: {
          inApp: false,
          email: false,
          mileageBefore: 500,
          daysBefore: 14,
        },
      }),
    ]

    test.each(['notify', 'baseline', 'dryRun'] as const)(
      'mode: %s でも記録を入れずにスキップする',
      async (mode) => {
        const bikes = [
          buildBike('user-1', 'bike-1'),
          buildBike('user-2', 'bike-2'),
        ]
        setEvaluation('bike-1', [buildItem()])
        setEvaluation('bike-2', [buildItem({ maintenanceId: 'log-bike-2' })])
        const { repository, transactionSpy, storedKeys } = createFakeRepository(
          unreachableUsers(),
          bikes
        )

        const result = await buildService(repository).run({ now: NOW, mode })

        expect(transactionSpy).not.toHaveBeenCalled()
        expect(storedKeys.size).toBe(0)
        expect(evaluationService.evaluate).not.toHaveBeenCalled()
        expect(emailSender.sendByType).not.toHaveBeenCalled()
        expect(result).toMatchObject({
          processedUserCount: 0,
          recordedKeyCount: 0,
          failedUserIds: [],
        })
      }
    )
  })

  describe('mode: baseline', () => {
    test('記録だけを入れ、アプリ内通知もメールも出さない', async () => {
      const users = [buildUser('user-1')]
      const bikes = [buildBike('user-1', 'bike-1')]
      const oil = buildItem({ stage: 'OVERDUE' })
      setEvaluation('bike-1', [oil], [keyOf({ ...oil, stage: 'UPCOMING' })])
      const { repository, writer, storedKeys } = createFakeRepository(
        users,
        bikes
      )

      const result = await buildService(repository).run({
        now: NOW,
        mode: 'baseline',
      })

      expect(result).toEqual({
        mode: 'baseline',
        processedUserCount: 1,
        processedBikeCount: 1,
        recordedKeyCount: 2,
        createdNotificationCount: 0,
        sentEmailCount: 0,
        failedUserIds: [],
        emailFailedUserIds: [],
      })
      expect(storedKeys.size).toBe(2)
      expect(writer.createNotification).not.toHaveBeenCalled()
      expect(emailSender.sendByType).not.toHaveBeenCalled()
      expect(repository.markEmailSent).not.toHaveBeenCalled()
    })

    test('baseline のあとの notify では同じ項目を知らせない', async () => {
      const users = [buildUser('user-1')]
      const bikes = [buildBike('user-1', 'bike-1')]
      setEvaluation('bike-1', [buildItem()])
      const { repository, notifications } = createFakeRepository(users, bikes)
      const service = buildService(repository)

      await service.run({ now: NOW, mode: 'baseline' })
      const result = await service.run({ now: NOW, mode: 'notify' })

      expect(result.createdNotificationCount).toBe(0)
      expect(notifications).toHaveLength(0)
      expect(emailSender.sendByType).not.toHaveBeenCalled()
    })
  })

  describe('mode: dryRun', () => {
    test('何も書き込まず、送るはずの内容と見込みの件数を返す', async () => {
      const users = [
        buildUser('user-1'),
        buildUser('user-2', {
          setting: {
            inApp: true,
            email: false,
            mileageBefore: 500,
            daysBefore: 14,
          },
        }),
      ]
      const bikes = [
        buildBike('user-1', 'bike-1'),
        buildBike('user-1', 'bike-2'),
        buildBike('user-2', 'bike-3'),
      ]
      const oil = buildItem({ stage: 'OVERDUE' })
      setEvaluation('bike-1', [oil], [keyOf({ ...oil, stage: 'UPCOMING' })])
      setEvaluation('bike-3', [buildItem({ maintenanceId: 'log-bike-3' })])
      const { repository, transactionSpy } = createFakeRepository(users, bikes)

      const result = await buildService(repository).run({
        now: NOW,
        mode: 'dryRun',
      })

      expect(result).toEqual({
        mode: 'dryRun',
        processedUserCount: 2,
        processedBikeCount: 3,
        recordedKeyCount: 3,
        createdNotificationCount: 2,
        sentEmailCount: 1,
        failedUserIds: [],
        emailFailedUserIds: [],
        previews: [
          {
            userId: 'user-1',
            myUserBikeId: 'bike-1',
            bikeName: 'bike-1号',
            title: 'bike-1号の点検 1件',
            body: 'エンジンオイル（12000km）',
            emailTo: 'user-1@example.com',
          },
          {
            userId: 'user-2',
            myUserBikeId: 'bike-3',
            bikeName: 'bike-3号',
            title: 'bike-3号の点検 1件',
            body: 'エンジンオイル（12000km）',
            emailTo: null,
          },
        ],
      })
      expect(transactionSpy).not.toHaveBeenCalled()
      expect(emailSender.sendByType).not.toHaveBeenCalled()
      expect(repository.markEmailSent).not.toHaveBeenCalled()
    })
  })

  describe('ページング', () => {
    test.each([
      { userCount: 250, expectedCalls: 3 },
      { userCount: 200, expectedCalls: 3 },
      { userCount: 0, expectedCalls: 1 },
    ])(
      '$userCount 人を100人ずつ取り出して全員を処理する',
      async ({ userCount, expectedCalls }) => {
        const users = Array.from({ length: userCount }, (_, i) =>
          buildUser(`user-${String(i).padStart(3, '0')}`)
        )
        const bikes = users.map((user, i) =>
          buildBike(user.userId, `bike-${i}`)
        )
        const { repository } = createFakeRepository(users, bikes)

        const result = await buildService(repository).run({
          now: NOW,
          mode: 'notify',
        })

        expect(result.processedUserCount).toBe(userCount)
        expect(result.processedBikeCount).toBe(userCount)
        expect(repository.findTargetUsers).toHaveBeenCalledTimes(expectedCalls)
        expect(repository.findTargetUsers).toHaveBeenNthCalledWith(1, null, 100)
        if (userCount > 100) {
          expect(repository.findTargetUsers).toHaveBeenNthCalledWith(
            2,
            'user-099',
            100
          )
        }
      }
    )
  })
})
