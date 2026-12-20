import type {
  InsuranceId,
  InsuranceType,
  MyUserBikeId,
  UserId,
} from '@repo/shared-types'
import type { InsuranceEntity } from '../entities/InsuranceEntity'

export interface IInsuranceRepository {
  /**
   * マイバイクの保険を取得する（満了日の新しい順）。種別を指定するとその種別だけ返す
   */
  findInsurances(
    myUserBikeId: MyUserBikeId,
    type?: InsuranceType
  ): Promise<InsuranceEntity[]>

  /**
   * マイバイクの保険を1件取得する。無ければ null
   */
  findInsuranceById(
    insuranceId: InsuranceId,
    myUserBikeId: MyUserBikeId
  ): Promise<InsuranceEntity | null>

  /**
   * ユーザーが持つ保険の件数（全マイバイクの合計）を数える
   */
  countInsurancesByUser(userId: UserId): Promise<number>

  /**
   * 保険を登録する（IDは採番する）
   */
  createInsurance(insurance: InsuranceEntity): Promise<InsuranceEntity>

  /**
   * 保険を更新する
   *
   * @remarks
   * 満了日が変わるときは、満了通知の送った記録を消す（新しい満了日で改めて知らせるため）。
   */
  updateInsurance(insurance: InsuranceEntity): Promise<InsuranceEntity>

  /**
   * 保険を削除する。無ければ何もしない
   */
  deleteInsurance(
    insuranceId: InsuranceId,
    myUserBikeId: MyUserBikeId
  ): Promise<void>
}
