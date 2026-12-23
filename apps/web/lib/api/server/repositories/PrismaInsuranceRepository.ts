import { type IInsuranceRepository, InsuranceEntity } from '@repo/shared-domain'
import {
  createInsuranceId,
  createMyUserBikeId,
  type InsuranceId,
  type InsuranceType,
  type MyUserBikeId,
  type UserId,
} from '@repo/shared-types'
import { PrismaRepositoryBase } from './PrismaRepositoryBase'

type InsuranceRow = {
  id: string
  userMyBikeId: string
  type: InsuranceType
  startDate: Date
  endDate: Date
  insurerName: string | null
  policyNumber: string | null
  premium: number | null
  coverageNote: string | null
  memo: string | null
  createdAt: Date
  updatedAt: Date
}

/**
 * `@db.Date` の列は UTC 0時の Date で読み書きされるため、暦日の文字列と相互に変換する
 */
const toDateOnly = (date: Date): string => date.toISOString().slice(0, 10)
const fromDateOnly = (dateOnly: string): Date =>
  new Date(`${dateOnly}T00:00:00Z`)

const mapToEntity = (row: InsuranceRow): InsuranceEntity =>
  new InsuranceEntity({
    insuranceId: createInsuranceId(row.id),
    myUserBikeId: createMyUserBikeId(row.userMyBikeId),
    type: row.type,
    startDate: toDateOnly(row.startDate),
    endDate: toDateOnly(row.endDate),
    insurerName: row.insurerName,
    policyNumber: row.policyNumber,
    premium: row.premium,
    coverageNote: row.coverageNote,
    memo: row.memo,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  })

const toWritableData = (insurance: InsuranceEntity) => ({
  type: insurance.type,
  startDate: fromDateOnly(insurance.startDate),
  endDate: fromDateOnly(insurance.endDate),
  insurerName: insurance.insurerName,
  policyNumber: insurance.policyNumber,
  premium: insurance.premium,
  coverageNote: insurance.coverageNote,
  memo: insurance.memo,
})

/**
 * マイバイクの保険（自賠責・任意保険）のPrisma実装
 */
export class PrismaInsuranceRepository
  extends PrismaRepositoryBase
  implements IInsuranceRepository
{
  async findInsurances(
    myUserBikeId: MyUserBikeId,
    type?: InsuranceType
  ): Promise<InsuranceEntity[]> {
    const rows = await this.connection.tUserMyBikeInsurance.findMany({
      where: { userMyBikeId: myUserBikeId, ...(type ? { type } : {}) },
      orderBy: [
        { endDate: 'desc' },
        { startDate: 'desc' },
        { createdAt: 'desc' },
      ],
    })
    return rows.map(mapToEntity)
  }

  async findInsuranceById(
    insuranceId: InsuranceId,
    myUserBikeId: MyUserBikeId
  ): Promise<InsuranceEntity | null> {
    const row = await this.connection.tUserMyBikeInsurance.findFirst({
      where: { id: insuranceId, userMyBikeId: myUserBikeId },
    })
    return row ? mapToEntity(row) : null
  }

  async countInsurancesByUser(userId: UserId): Promise<number> {
    return this.connection.tUserMyBikeInsurance.count({
      where: { userMyBike: { userId } },
    })
  }

  async createInsurance(insurance: InsuranceEntity): Promise<InsuranceEntity> {
    const row = await this.connection.tUserMyBikeInsurance.create({
      data: {
        userMyBikeId: insurance.myUserBikeId,
        ...toWritableData(insurance),
      },
    })
    return mapToEntity(row)
  }

  async updateInsurance(insurance: InsuranceEntity): Promise<InsuranceEntity> {
    const data = toWritableData(insurance)
    // 満了日が変わるなら、満了通知の送った記録を消して新しい満了日で改めて知らせる
    await this.connection.tUserMyBikeInsuranceReminder.deleteMany({
      where: {
        insuranceId: insurance.id,
        insurance: { endDate: { not: data.endDate } },
      },
    })
    const row = await this.connection.tUserMyBikeInsurance.update({
      where: { id: insurance.id },
      data,
    })
    return mapToEntity(row)
  }

  async deleteInsurance(
    insuranceId: InsuranceId,
    myUserBikeId: MyUserBikeId
  ): Promise<void> {
    await this.connection.tUserMyBikeInsurance.deleteMany({
      where: { id: insuranceId, userMyBikeId: myUserBikeId },
    })
  }
}
