import { NextRequest, NextResponse } from 'next/server'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

const requireSystemApiKey = vi.fn()
const run = vi.fn()

vi.mock('@/lib/api/systemApiKeyAuth', () => ({
  requireSystemApiKey: (request: NextRequest) => requireSystemApiKey(request),
}))
vi.mock('@repo/database', () => ({ prisma: {} }))
vi.mock('@repo/email', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@repo/email')>()),
  EmailService: class {},
  ResendEmailRepository: class {},
}))
vi.mock(
  '@/lib/api/server/repositories/PrismaMaintenanceReminderRepository',
  () => ({ PrismaMaintenanceReminderRepository: class {} })
)
vi.mock(
  '@/lib/api/server/services/MaintenanceReminderBatchService',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('@/lib/api/server/services/MaintenanceReminderBatchService')
    >()),
    MaintenanceReminderBatchService: class {
      run = run
    },
  })
)

const { POST } = await import('@/app/api/internal/maintenance-reminders/route')

const buildRequest = (query = '') =>
  new NextRequest(
    `http://localhost/api/internal/maintenance-reminders${query}`,
    {
      method: 'POST',
      headers: { authorization: 'Bearer test-key' },
    }
  )

const buildResult = (mode: string) => ({
  mode,
  processedUserCount: 2,
  processedBikeCount: 3,
  recordedKeyCount: 4,
  createdNotificationCount: 1,
  sentEmailCount: 1,
  failedUserIds: [],
  emailFailedUserIds: [],
})

describe('POST /api/internal/maintenance-reminders', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    requireSystemApiKey.mockResolvedValue({})
    run.mockImplementation(async ({ mode }: { mode: string }) =>
      buildResult(mode)
    )
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  test('システムAPIキーの認証に失敗したら401を返し、バッチを動かさない', async () => {
    requireSystemApiKey.mockResolvedValue({
      error: NextResponse.json({ message: 'Unauthorized' }, { status: 401 }),
    })

    const response = await POST(buildRequest())

    expect(response.status).toBe(401)
    expect(run).not.toHaveBeenCalled()
  })

  test('mode を指定しなければ notify で動かす', async () => {
    const response = await POST(buildRequest())

    expect(response.status).toBe(200)
    expect(run).toHaveBeenCalledWith({ now: expect.any(Date), mode: 'notify' })
    expect(await response.json()).toMatchObject({
      ...buildResult('notify'),
      message: expect.stringContaining('mode: notify'),
    })
  })

  test.each(['notify', 'baseline', 'dryRun'])(
    'mode=%s を受け付ける',
    async (mode) => {
      const response = await POST(buildRequest(`?mode=${mode}`))

      expect(response.status).toBe(200)
      expect(run).toHaveBeenCalledWith({ now: expect.any(Date), mode })
    }
  )

  test.each(['notify', 'baseline', 'dryRun'])(
    'シークレットが未設定なら、mode=%s でも500を返し、バッチを動かさない',
    async (mode) => {
      vi.stubEnv('EMAIL_UNSUBSCRIBE_SECRET', '')

      const response = await POST(buildRequest(`?mode=${mode}`))

      expect(response.status).toBe(500)
      expect(await response.json()).toEqual({
        message: expect.stringContaining('EMAIL_UNSUBSCRIBE_SECRET'),
      })
      expect(run).not.toHaveBeenCalled()
    }
  )

  test.each(['', 'dryrun', 'send'])(
    'mode=%s は400を返し、バッチを動かさない',
    async (mode) => {
      const response = await POST(buildRequest(`?mode=${mode}`))

      expect(response.status).toBe(400)
      expect(await response.json()).toEqual({
        message:
          'mode は notify / baseline / dryRun のいずれかを指定してください',
      })
      expect(run).not.toHaveBeenCalled()
    }
  )
})
