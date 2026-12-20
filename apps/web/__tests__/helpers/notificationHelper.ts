import { type Prisma, prisma } from '@repo/database'

/**
 * テストユーザーの TNotification を直接DBに作成する
 */
export async function createTestNotification(
  userId: string,
  options: {
    type?: string
    title?: string
    body?: string
    isRead?: boolean
    metadata?: Prisma.InputJsonObject
  } = {}
): Promise<string> {
  const record = await prisma.tNotification.create({
    data: {
      userId,
      type: (options.type ?? 'FOLLOWED') as never,
      title: options.title ?? 'テスト通知',
      body: options.body ?? 'テスト通知の本文',
      isRead: options.isRead ?? false,
      metadata: options.metadata ?? undefined,
    },
  })
  return record.id
}

/**
 * ADMIN ロールのテストユーザーを作成してトークンを取得する
 */
export async function createAdminUser(
  _token: string,
  userId: string
): Promise<void> {
  await prisma.mUser.update({
    where: { id: userId },
    data: { role: 'ADMIN' },
  })
}

/**
 * システムアナウンスをDBで直接公開する
 */
export async function publishTestAnnouncement(id: string): Promise<void> {
  await prisma.mSystemAnnouncement.update({
    where: { id },
    data: { status: 'PUBLISHED', publishedAt: new Date() },
  })
}

/**
 * システムアナウンスをDBに直接作成する
 */
export async function createTestAnnouncement(
  adminUserId: string,
  options: {
    type?: string
    title?: string
    body?: string
    version?: string
  } = {}
): Promise<string> {
  const record = await prisma.mSystemAnnouncement.create({
    data: {
      type: (options.type ?? 'SYSTEM_MAINTENANCE') as never,
      title: options.title ?? 'テストアナウンス',
      body: options.body ?? 'テストアナウンスの本文',
      version: options.version ?? null,
      createdBy: adminUserId,
    },
  })
  return record.id
}
