import { type NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@repo/database'
import {
  EmailService,
  ResendEmailRepository,
  UnsubscribeTokenService,
} from '@repo/email'
import { getCurrentDate } from '@repo/shared-utils'
import { PrismaInsuranceReminderRepository } from '@/lib/api/server/repositories/PrismaInsuranceReminderRepository'
import {
  INSURANCE_REMINDER_BATCH_MODES,
  InsuranceReminderBatchService,
} from '@/lib/api/server/services/InsuranceReminderBatchService'
import { requireSystemApiKey } from '@/lib/api/systemApiKeyAuth'

const ModeSchema = z.enum(INSURANCE_REMINDER_BATCH_MODES)

/**
 * 満了日が近い・過ぎた保険を知らせる内部API
 *
 * @remarks
 * GitHub Actionsの日次スケジュール（`.github/workflows/maintenance-reminders.yml`）から
 * メンテナンス通知のあとに呼び出される想定。`MSystemApiKey` によるハッシュ照合で保護する。
 * クエリ `mode` は notify（既定）/ baseline / dryRun。
 * `EMAIL_UNSUBSCRIBE_SECRET` がなければ、どの `mode` でも何も書き込まずに 500 を返す。
 */
export async function POST(request: NextRequest) {
  const auth = await requireSystemApiKey(request)
  if ('error' in auth) return auth.error

  const parsedMode = ModeSchema.safeParse(
    request.nextUrl.searchParams.get('mode') ?? 'notify'
  )
  if (!parsedMode.success) {
    return NextResponse.json(
      {
        message: `mode は ${INSURANCE_REMINDER_BATCH_MODES.join(' / ')} のいずれかを指定してください`,
      },
      { status: 400 }
    )
  }

  let unsubscribeTokenService: UnsubscribeTokenService
  try {
    unsubscribeTokenService = new UnsubscribeTokenService(
      process.env.EMAIL_UNSUBSCRIBE_SECRET
    )
  } catch (error) {
    console.error('保険の満了通知バッチを開始できません', error)
    return NextResponse.json(
      {
        message:
          error instanceof Error
            ? error.message
            : '保険の満了通知バッチを開始できません',
      },
      { status: 500 }
    )
  }

  const service = new InsuranceReminderBatchService(
    new PrismaInsuranceReminderRepository(prisma),
    new EmailService(
      new ResendEmailRepository(
        process.env.RESEND_API_KEY,
        process.env.RESEND_FROM_EMAIL
      )
    ),
    unsubscribeTokenService
  )

  const result = await service.run({
    now: getCurrentDate(),
    mode: parsedMode.data,
  })

  return NextResponse.json({
    ...result,
    message: `保険の満了通知バッチが完了しました（mode: ${result.mode} / 対象: ${result.processedUserCount}人 / 失敗: ${result.failedUserIds.length}人 / メール失敗: ${result.emailFailedUserIds.length}人）`,
  })
}
