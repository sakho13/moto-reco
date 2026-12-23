import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { UnsubscribeKind } from '@repo/email'
import type { InsuranceStatusTarget } from '@repo/shared-domain'
import {
  createInsuranceId,
  createMyUserBikeId,
  createUserId,
  type UserId,
} from '@repo/shared-types'
import type {
  IInsuranceReminderRepository,
  IInsuranceReminderWriter,
  InsuranceReminderNotificationInput,
  InsuranceReminderRecordInput,
  InsuranceReminderTargetBike,
  InsuranceReminderTargetUser,
} from '@/lib/api/server/interfaces/IInsuranceReminderRepository'
import {
  InsuranceReminderBatchService,
  type InsuranceReminderEmailSender,
} from '@/lib/api/server/services/InsuranceReminderBatchService'

/** 2027-03-31 09:00 JST */
const NOW = new Date('2027-03-31T00:00:00.000Z')

const buildUser = (
  id: string,
  overrides: Partial<InsuranceReminderTargetUser> = {}
): InsuranceReminderTargetUser => ({
  userId: createUserId(id),
  name: `ユーザー${id}`,
  notificationEmail: `${id}@example.com`,
  setting: { inApp: true, email: true, daysBefore: 30 },
  ...overrides,
})

const insurance = (
  id: string,
  startDate: string,
  endDate: string,
  type: InsuranceStatusTarget['type'] = 'COMPULSORY'
): InsuranceStatusTarget => ({
  insuranceId: createInsuranceId(id),
  type,
  startDate,
  endDate,
})

const buildBike = (
  userId: string,
  id: string,
  insurances: InsuranceStatusTarget[],
  overrides: Partial<InsuranceReminderTargetBike> = {}
): InsuranceReminderTargetBike => ({
  userId: createUserId(userId),
  myUserBikeId: createMyUserBikeId(id),
  nickname: `${id}号`,
  manufacturerName: 'ホンダ',
  modelName: 'CB400SF',
  insurances,
  sentKeys: [],
  ...overrides,
})

const recordKey = (record: InsuranceReminderRecordInput) =>
  `${record.myUserBikeId}:${record.insuranceId}:${record.stage}`

/**
 * ユニーク制約で重複を飛ばす振る舞いを真似たリポジトリ
 */
const createFakeRepository = (
  users: InsuranceReminderTargetUser[],
  bikes: InsuranceReminderTargetBike[]
) => {
  const storedKeys = new Set<string>()
  const notifications: InsuranceReminderNotificationInput[] = []
  let reminderSeq = 0

  const writer = {
    insertReminders: vi.fn(
      async (records: readonly InsuranceReminderRecordInput[]) =>
        records
          .filter((record) => !storedKeys.has(recordKey(record)))
          .map((record) => {
            storedKeys.add(recordKey(record))
            reminderSeq += 1
            return { ...record, id: `reminder-${reminderSeq}` }
          })
    ),
    createNotification: vi.fn(
      async (input: InsuranceReminderNotificationInput) => {
        notifications.push(input)
        return `notification-${notifications.length}`
      }
    ),
    linkNotification: vi.fn(async () => {}),
  } satisfies IInsuranceReminderWriter

  const repository = {
    findTargetUsers: vi.fn(async (afterUserId: UserId | null, limit: number) =>
      users
        .filter((user) => afterUserId === null || user.userId > afterUserId)
        .sort((a, b) => a.userId.localeCompare(b.userId))
        .slice(0, limit)
    ),
    findOwnedBikes: vi.fn(async (userIds: readonly UserId[]) =>
      bikes.filter((bike) => userIds.includes(bike.userId))
    ),
    transaction: async <T>(
      fn: (writer: IInsuranceReminderWriter) => Promise<T>
    ): Promise<T> => fn(writer),
    markEmailSent: vi.fn(async () => {}),
  } satisfies IInsuranceReminderRepository

  return { repository, writer, storedKeys, notifications }
}

describe('InsuranceReminderBatchService.run()', () => {
  let emailSender: InsuranceReminderEmailSender & {
    sendByType: ReturnType<typeof vi.fn>
  }
  let issue: ReturnType<
    typeof vi.fn<(userId: UserId, kind: UnsubscribeKind) => string>
  >

  const buildService = (repository: IInsuranceReminderRepository) =>
    new InsuranceReminderBatchService(repository, emailSender, { issue })

  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    emailSender = { sendByType: vi.fn().mockResolvedValue(undefined) }
    issue = vi.fn(
      (userId: UserId, kind: UnsubscribeKind) => `${kind}-${userId}`
    )
  })

  test('notify: 満了が近い保険をバイクごとに1件のアプリ内通知にし、ユーザーに1通のメールを送る', async () => {
    const { repository, notifications } = createFakeRepository(
      [buildUser('u1')],
      [
        buildBike('u1', 'bike-1', [
          insurance('c1', '2025-04-20', '2027-04-20'),
          insurance('v1', '2026-03-25', '2027-03-25', 'VOLUNTARY'),
        ]),
        buildBike('u1', 'bike-2', [
          insurance('c2', '2026-01-01', '2028-01-01'),
        ]),
      ]
    )

    const result = await buildService(repository).run({
      now: NOW,
      mode: 'notify',
    })

    expect(result).toMatchObject({
      mode: 'notify',
      processedUserCount: 1,
      processedBikeCount: 2,
      recordedKeyCount: 2,
      createdNotificationCount: 1,
      sentEmailCount: 1,
      failedUserIds: [],
      emailFailedUserIds: [],
    })
    expect(notifications).toHaveLength(1)
    expect(notifications[0]).toMatchObject({
      userId: 'u1',
      title: 'bike-1号に満了した保険があります',
      metadata: {
        myUserBikeId: 'bike-1',
        items: [
          {
            insuranceId: 'c1',
            type: 'COMPULSORY',
            stage: 'UPCOMING',
            endDate: '2027-04-20',
          },
          {
            insuranceId: 'v1',
            type: 'VOLUNTARY',
            stage: 'EXPIRED',
            endDate: '2027-03-25',
          },
        ],
      },
    })
    expect(issue).toHaveBeenCalledWith('u1', 'insurance')
    expect(emailSender.sendByType).toHaveBeenCalledWith('INSURANCE_REMINDER', {
      to: 'u1@example.com',
      userName: 'ユーザーu1',
      unsubscribeToken: 'insurance-u1',
      bikes: [
        {
          myUserBikeId: 'bike-1',
          bikeName: 'bike-1号',
          items: [
            expect.objectContaining({
              typeName: '自賠責保険',
              stage: 'UPCOMING',
            }),
            expect.objectContaining({ typeName: '任意保険', stage: 'EXPIRED' }),
          ],
        },
      ],
    })
    expect(repository.markEmailSent).toHaveBeenCalledWith(
      ['reminder-1', 'reminder-2'],
      expect.any(Date)
    )
  })

  test('同じ日にもう一度動かしても、同じ保険・段階は知らせない', async () => {
    const { repository, notifications } = createFakeRepository(
      [buildUser('u1')],
      [buildBike('u1', 'bike-1', [insurance('c1', '2025-04-20', '2027-04-20')])]
    )
    const service = buildService(repository)

    await service.run({ now: NOW, mode: 'notify' })
    const second = await service.run({ now: NOW, mode: 'notify' })

    expect(second.recordedKeyCount).toBe(0)
    expect(second.sentEmailCount).toBe(0)
    expect(notifications).toHaveLength(1)
    expect(emailSender.sendByType).toHaveBeenCalledTimes(1)
  })

  test('アプリ内がオフならアプリ内通知を作らず、メールだけ送る', async () => {
    const { repository, notifications } = createFakeRepository(
      [
        buildUser('u1', {
          setting: { inApp: false, email: true, daysBefore: 30 },
        }),
      ],
      [buildBike('u1', 'bike-1', [insurance('c1', '2025-04-20', '2027-04-20')])]
    )

    const result = await buildService(repository).run({
      now: NOW,
      mode: 'notify',
    })

    expect(result.createdNotificationCount).toBe(0)
    expect(result.sentEmailCount).toBe(1)
    expect(notifications).toHaveLength(0)
  })

  test('メールがオフか通知用メールアドレスがなければ、メールは送らない', async () => {
    const { repository } = createFakeRepository(
      [
        buildUser('u1', {
          setting: { inApp: true, email: false, daysBefore: 30 },
        }),
        buildUser('u2', { notificationEmail: null }),
      ],
      [
        buildBike('u1', 'bike-1', [
          insurance('c1', '2025-04-20', '2027-04-20'),
        ]),
        buildBike('u2', 'bike-2', [
          insurance('c2', '2025-04-20', '2027-04-20'),
        ]),
      ]
    )

    const result = await buildService(repository).run({
      now: NOW,
      mode: 'notify',
    })

    expect(result.createdNotificationCount).toBe(2)
    expect(result.sentEmailCount).toBe(0)
    expect(emailSender.sendByType).not.toHaveBeenCalled()
  })

  test('通知設定の何日前より先の保険は知らせない', async () => {
    const { repository } = createFakeRepository(
      [
        buildUser('u1', {
          setting: { inApp: true, email: true, daysBefore: 14 },
        }),
      ],
      [buildBike('u1', 'bike-1', [insurance('c1', '2025-04-20', '2027-04-20')])]
    )

    const result = await buildService(repository).run({
      now: NOW,
      mode: 'notify',
    })

    expect(result.recordedKeyCount).toBe(0)
    expect(result.createdNotificationCount).toBe(0)
  })

  test('baseline: 送った記録だけを入れ、通知もメールも出さない', async () => {
    const { repository, notifications, storedKeys } = createFakeRepository(
      [buildUser('u1')],
      [buildBike('u1', 'bike-1', [insurance('c1', '2025-04-20', '2027-04-20')])]
    )

    const result = await buildService(repository).run({
      now: NOW,
      mode: 'baseline',
    })

    expect(result.recordedKeyCount).toBe(1)
    expect(storedKeys.size).toBe(1)
    expect(notifications).toHaveLength(0)
    expect(emailSender.sendByType).not.toHaveBeenCalled()
  })

  test('dryRun: 何も書き込まず、送るはずの内容を返す', async () => {
    const { repository, writer } = createFakeRepository(
      [buildUser('u1')],
      [buildBike('u1', 'bike-1', [insurance('c1', '2025-04-20', '2027-04-20')])]
    )

    const result = await buildService(repository).run({
      now: NOW,
      mode: 'dryRun',
    })

    expect(writer.insertReminders).not.toHaveBeenCalled()
    expect(emailSender.sendByType).not.toHaveBeenCalled()
    expect(result).toMatchObject({
      recordedKeyCount: 1,
      createdNotificationCount: 1,
      sentEmailCount: 1,
      previews: [
        {
          userId: 'u1',
          myUserBikeId: 'bike-1',
          bikeName: 'bike-1号',
          title: 'bike-1号の保険の満了日が近づいています',
          emailTo: 'u1@example.com',
        },
      ],
    })
  })

  test('メール送信に失敗したら emailFailedUserIds に入れ、送信日時は記録しない', async () => {
    emailSender.sendByType.mockRejectedValue(new Error('送信失敗'))
    const { repository, notifications } = createFakeRepository(
      [buildUser('u1')],
      [buildBike('u1', 'bike-1', [insurance('c1', '2025-04-20', '2027-04-20')])]
    )

    const result = await buildService(repository).run({
      now: NOW,
      mode: 'notify',
    })

    expect(result.emailFailedUserIds).toEqual(['u1'])
    expect(result.sentEmailCount).toBe(0)
    expect(notifications).toHaveLength(1)
    expect(repository.markEmailSent).not.toHaveBeenCalled()
  })

  test('バイクの取得に失敗したら、そのページのユーザーを failedUserIds に入れて続ける', async () => {
    const { repository } = createFakeRepository([buildUser('u1')], [])
    repository.findOwnedBikes.mockRejectedValueOnce(new Error('DBエラー'))

    const result = await buildService(repository).run({
      now: NOW,
      mode: 'notify',
    })

    expect(result.failedUserIds).toEqual(['u1'])
    expect(result.processedUserCount).toBe(0)
  })

  test('アプリ内もメールも届け先がないユーザーは処理しない', async () => {
    const { repository } = createFakeRepository(
      [
        buildUser('u1', {
          setting: { inApp: false, email: false, daysBefore: 30 },
        }),
      ],
      [buildBike('u1', 'bike-1', [insurance('c1', '2025-04-20', '2027-04-20')])]
    )

    const result = await buildService(repository).run({
      now: NOW,
      mode: 'notify',
    })

    expect(result.processedUserCount).toBe(0)
    expect(repository.findOwnedBikes).toHaveBeenCalledWith([])
  })
})
