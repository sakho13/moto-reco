import { prisma } from '@repo/database'
import type { AwardCategory, UserId } from '@repo/shared-types'
import { PrismaAwardRepository } from '../repositories/PrismaAwardRepository'
import { AwardService } from '../services/AwardService'

/**
 * 記録の保存（コミット）後にアワードを判定する
 *
 * @remarks
 * 判定に失敗しても記録の保存は成功として扱うため、例外は投げずにログに残す。
 * 取りこぼした判定は、バッジコレクションの取得時に判定し直して直す。
 * 記録のトランザクションの外で呼ぶこと。
 *
 * @param categories - 記録で値が変わりうる指標
 */
export async function evaluateAwardsAfterRecord(
  userId: UserId,
  categories: readonly AwardCategory[]
): Promise<void> {
  try {
    const service = new AwardService(new PrismaAwardRepository(prisma))
    await service.evaluateAfterRecord(userId, categories)
  } catch (error) {
    console.error('アワードの判定に失敗しました', error)
  }
}
