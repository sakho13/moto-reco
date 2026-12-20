import type {
  Insurance,
  InsuranceId,
  InsuranceType,
  MyUserBikeId,
} from '@repo/shared-types'
import { ApiV1Error } from '../errors/ApiV1Error'

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/

/**
 * マイバイクの保険（自賠責・任意保険）の契約1件を表すエンティティ
 *
 * @remarks
 * 日付は JST の暦日を `YYYY-MM-DD` で持つ。満了日の当日までを有効とみなす。
 * 更新（契約の更新）は上書きせず、新しい契約として別のエンティティを作る。
 */
export class InsuranceEntity {
  private readonly _value: Insurance

  constructor(insurance: Insurance) {
    if (
      !DATE_ONLY_PATTERN.test(insurance.startDate) ||
      !DATE_ONLY_PATTERN.test(insurance.endDate)
    ) {
      throw new ApiV1Error(
        'INVALID_REQUEST',
        '保険期間の日付はYYYY-MM-DD形式である必要があります'
      )
    }
    if (insurance.startDate > insurance.endDate) {
      throw new ApiV1Error(
        'INVALID_REQUEST',
        '満了日は開始日以降の日付を指定してください'
      )
    }
    if (
      insurance.premium !== null &&
      (!Number.isInteger(insurance.premium) || insurance.premium < 0)
    ) {
      throw new ApiV1Error(
        'INVALID_REQUEST',
        '保険料は0以上の整数である必要があります'
      )
    }
    if (insurance.type === 'COMPULSORY' && insurance.coverageNote !== null) {
      throw new ApiV1Error(
        'INVALID_REQUEST',
        '補償内容は任意保険のときだけ指定できます'
      )
    }

    this._value = insurance
  }

  public get id(): InsuranceId {
    return this._value.insuranceId
  }

  public get myUserBikeId(): MyUserBikeId {
    return this._value.myUserBikeId
  }

  public get type(): InsuranceType {
    return this._value.type
  }

  public get startDate(): string {
    return this._value.startDate
  }

  public get endDate(): string {
    return this._value.endDate
  }

  public get insurerName(): string | null {
    return this._value.insurerName
  }

  public get policyNumber(): string | null {
    return this._value.policyNumber
  }

  public get premium(): number | null {
    return this._value.premium
  }

  public get coverageNote(): string | null {
    return this._value.coverageNote
  }

  public get memo(): string | null {
    return this._value.memo
  }

  public get createdAt(): Date {
    return this._value.createdAt
  }

  public get updatedAt(): Date {
    return this._value.updatedAt
  }

  public toJson(): Insurance {
    return { ...this._value }
  }
}
