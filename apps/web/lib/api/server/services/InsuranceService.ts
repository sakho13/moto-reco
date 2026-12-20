import {
  ApiV1Error,
  type IInsuranceRepository,
  type IMyUserBikeRepository,
  InsuranceEntity,
  InsuranceStatusService,
  type UserEntity,
} from '@repo/shared-domain'
import {
  type ApiResponseInsuranceItem,
  createInsuranceId,
  INSURANCE_TYPE_NAMES,
  type InsuranceId,
  type InsuranceType,
  type InsuranceUpsertRequest,
  type MyUserBikeId,
  type UserId,
} from '@repo/shared-types'
import { getCurrentDate } from '@repo/shared-utils'

type GetInsurancesParams = {
  myUserBikeId: MyUserBikeId
  userId: UserId
  type?: InsuranceType
}

type GetInsuranceParams = {
  myUserBikeId: MyUserBikeId
  userId: UserId
  insuranceId: InsuranceId
}

type CreateInsuranceParams = {
  myUserBikeId: MyUserBikeId
  user: UserEntity
  input: InsuranceUpsertRequest
}

type UpdateInsuranceParams = {
  myUserBikeId: MyUserBikeId
  userId: UserId
  insuranceId: InsuranceId
  input: InsuranceUpsertRequest
}

/**
 * マイバイクの保険（自賠責・任意保険）を管理するサービス
 *
 * @remarks
 * 期限の状態（満了が近い・過ぎた・更新済み）はサーバーの時刻（JST の暦日）で判定して返す。
 * 契約の更新は上書きせず、新しい契約として登録する。
 */
export class InsuranceService {
  constructor(
    private readonly _myUserBikeRepository: IMyUserBikeRepository,
    private readonly _insuranceRepository: IInsuranceRepository,
    private readonly _statusService: InsuranceStatusService = new InsuranceStatusService()
  ) {}

  /**
   * 保険の一覧を取得する（満了日の新しい順）
   *
   * @throws ApiV1Error バイクが見つからない場合(NOT_FOUND)
   */
  public async getInsurances(
    params: GetInsurancesParams
  ): Promise<ApiResponseInsuranceItem[]> {
    await this.assertOwnedBike(params.myUserBikeId, params.userId)

    // 更新済みの判定には同じ種別の契約がすべて要るため、種別で絞るときも全件から判定する
    const all = await this._insuranceRepository.findInsurances(
      params.myUserBikeId
    )
    const now = getCurrentDate()
    return all
      .filter((insurance) => !params.type || insurance.type === params.type)
      .map((insurance) => this.toResponse(insurance, all, now))
  }

  /**
   * 保険を1件取得する
   *
   * @throws ApiV1Error バイクか保険が見つからない場合(NOT_FOUND)
   */
  public async getInsurance(
    params: GetInsuranceParams
  ): Promise<ApiResponseInsuranceItem> {
    await this.assertOwnedBike(params.myUserBikeId, params.userId)
    const insurance = await this.findInsurance(
      params.insuranceId,
      params.myUserBikeId
    )
    return this.toResponseWithSiblings(insurance)
  }

  /**
   * 保険を登録する
   *
   * @throws ApiV1Error 登録件数の上限(INVALID_REQUEST)、バイクが見つからない場合(NOT_FOUND)
   */
  public async createInsurance(
    params: CreateInsuranceParams
  ): Promise<ApiResponseInsuranceItem> {
    await this.assertOwnedBike(params.myUserBikeId, params.user.id)

    const limits = params.user.limits
    if (limits.insurance !== null) {
      const count = await this._insuranceRepository.countInsurancesByUser(
        params.user.id
      )
      if (limits.isOver('insurance', count)) {
        throw new ApiV1Error(
          'INVALID_REQUEST',
          limits.limitMessage('insurance')
        )
      }
    }

    const now = getCurrentDate()
    const created = await this._insuranceRepository.createInsurance(
      new InsuranceEntity({
        insuranceId: createInsuranceId(''),
        myUserBikeId: params.myUserBikeId,
        ...params.input,
        createdAt: now,
        updatedAt: now,
      })
    )
    return this.toResponseWithSiblings(created)
  }

  /**
   * 保険を更新する（全項目の置き換え）
   *
   * @throws ApiV1Error バイクか保険が見つからない場合(NOT_FOUND)
   */
  public async updateInsurance(
    params: UpdateInsuranceParams
  ): Promise<ApiResponseInsuranceItem> {
    await this.assertOwnedBike(params.myUserBikeId, params.userId)
    const existing = await this.findInsurance(
      params.insuranceId,
      params.myUserBikeId
    )

    const updated = await this._insuranceRepository.updateInsurance(
      new InsuranceEntity({
        ...existing.toJson(),
        ...params.input,
        updatedAt: getCurrentDate(),
      })
    )
    return this.toResponseWithSiblings(updated)
  }

  /**
   * 保険を削除する（送った満了通知の記録も一緒に消える）
   *
   * @throws ApiV1Error バイクか保険が見つからない場合(NOT_FOUND)
   */
  public async deleteInsurance(params: GetInsuranceParams): Promise<void> {
    await this.assertOwnedBike(params.myUserBikeId, params.userId)
    await this.findInsurance(params.insuranceId, params.myUserBikeId)
    await this._insuranceRepository.deleteInsurance(
      params.insuranceId,
      params.myUserBikeId
    )
  }

  private async assertOwnedBike(
    myUserBikeId: MyUserBikeId,
    userId: UserId
  ): Promise<void> {
    const myUserBike = await this._myUserBikeRepository.findMyUserBikeById(
      myUserBikeId,
      userId
    )
    if (!myUserBike) {
      throw new ApiV1Error('NOT_FOUND', '指定されたバイクが見つかりません')
    }
  }

  private async findInsurance(
    insuranceId: InsuranceId,
    myUserBikeId: MyUserBikeId
  ): Promise<InsuranceEntity> {
    const insurance = await this._insuranceRepository.findInsuranceById(
      insuranceId,
      myUserBikeId
    )
    if (!insurance) {
      throw new ApiV1Error('NOT_FOUND', '指定された保険が見つかりません')
    }
    return insurance
  }

  private async toResponseWithSiblings(
    insurance: InsuranceEntity
  ): Promise<ApiResponseInsuranceItem> {
    const siblings = await this._insuranceRepository.findInsurances(
      insurance.myUserBikeId,
      insurance.type
    )
    return this.toResponse(insurance, siblings, getCurrentDate())
  }

  private toResponse(
    insurance: InsuranceEntity,
    siblings: readonly InsuranceEntity[],
    now: Date
  ): ApiResponseInsuranceItem {
    const summary = this._statusService.evaluate(
      insurance.toJson(),
      siblings.map((sibling) => sibling.toJson()),
      now
    )
    return {
      insuranceId: insurance.id,
      type: insurance.type,
      typeName: INSURANCE_TYPE_NAMES[insurance.type],
      startDate: insurance.startDate,
      endDate: insurance.endDate,
      insurerName: insurance.insurerName,
      policyNumber: insurance.policyNumber,
      premium: insurance.premium,
      coverageNote: insurance.coverageNote,
      memo: insurance.memo,
      status: summary.status,
      isExpired: summary.isExpired,
      daysUntilExpiry: summary.daysUntilExpiry,
      createdAt: insurance.createdAt.toISOString(),
      updatedAt: insurance.updatedAt.toISOString(),
    }
  }
}
