import type { IUserGuideTourRepository } from '@repo/shared-domain'
import type { UserId } from '@repo/shared-types'
import { PrismaRepositoryBase } from './PrismaRepositoryBase'

export class PrismaUserGuideTourRepository
  extends PrismaRepositoryBase
  implements IUserGuideTourRepository
{
  async findDismissedAt(userId: UserId): Promise<Date | null> {
    const row = await this.connection.tUserGuideTourDismissal.findUnique({
      where: { userId },
      select: { dismissedAt: true },
    })
    return row?.dismissedAt ?? null
  }

  async saveDismissedAt(userId: UserId, dismissedAt: Date): Promise<Date> {
    const row = await this.connection.tUserGuideTourDismissal.upsert({
      where: { userId },
      create: { userId, dismissedAt },
      update: {},
      select: { dismissedAt: true },
    })
    return row.dismissedAt
  }
}
