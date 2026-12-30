import {
  AWARD_DEFINITIONS,
  AWARD_GRADE_LABELS,
  AWARD_TOURING_DISTANCE_MAX_PER_TOURING_KM,
  AWARD_USER_SCOPE_KEY,
  type AwardBikeSummary,
  AwardEvaluationService,
  type AwardNextTier,
  type AwardStatistics,
  getAwardDefinition,
  getAwardGrade,
  getBikeStatisticValue,
  getUserStatisticValue,
  type IAwardRepository,
  type UserAwardRecord,
} from '@repo/shared-domain'
import type {
  ApiResponseAwardBikeGroup,
  ApiResponseAwardBook,
  ApiResponseAwardNextGoal,
  ApiResponseAwardProgress,
  ApiResponseUnlockedAward,
  ApiResponseUnseenAwards,
  AwardCategory,
  AwardCategoryDefinition,
  AwardGrade,
  MyUserBikeId,
  UserAwardId,
  UserId,
} from '@repo/shared-types'
import { getCurrentDate } from '@repo/shared-utils'

/** 削除した愛車で、獲得時の名前も残っていないときの表示名 */
const DELETED_BIKE_NAME = '手放した愛車'

/**
 * 愛車の登録のバッジの指標
 *
 * @remarks
 * 「次のバッジ」では特別に扱う。愛車がまだないうちは、ほかの記録を付けられないため
 * 「はじめての愛車」を最優先の目標にする。2台目からはバイクを買い足すことになり、
 * 記録を続ける目標にならないため、二段からは次の目標に選ばない。
 */
const BIKE_COUNT_CATEGORY: AwardCategory = 'BIKE_COUNT'

/** バッジの定義の並び（演出の順番に使う） */
const AWARD_CATEGORY_ORDER: readonly AwardCategory[] = AWARD_DEFINITIONS.map(
  (d) => d.category
)

/**
 * 未確認のアワードを演出の順番に並べる
 *
 * @remarks
 * 獲得した順に見せる。同時に獲得したもの（1回の記録で複数獲得したとき）は、
 * バッジの定義の並び（ライダーのバッジ → 愛車ごとのバッジ）、段階の順にする。
 */
function compareUnseenAwards(a: UserAwardRecord, b: UserAwardRecord): number {
  return (
    a.achievedAt.getTime() - b.achievedAt.getTime() ||
    AWARD_CATEGORY_ORDER.indexOf(a.category) -
      AWARD_CATEGORY_ORDER.indexOf(b.category) ||
    a.tier - b.tier
  )
}

/**
 * バッジの共有画像に載せる内容
 */
export type AwardShareCard = {
  category: AwardCategory
  tier: number
  totalTierCount: number
  grade: AwardGrade
  /** 格の名前（例: ゴールド） */
  gradeLabel: string
  /** 指標の名前（例: 愛車総走行距離） */
  categoryName: string
  title: string
  description: string
  /** ライダーの名前。入れないときは null */
  riderName: string | null
  /** 愛車の名前（獲得したときの名前）。ライダーのバッジ、または入れないときは null */
  bikeName: string | null
  achievedAt: Date
}

type AwardContext = {
  statistics: AwardStatistics
  bikes: AwardBikeSummary[]
}

/**
 * アワード（バッジ）のアプリケーションサービス
 *
 * @remarks
 * - 記録の保存後に `evaluateAfterRecord` を呼び、獲得したアワードを保存する
 * - 初めて判定するユーザーは、これまでの記録で獲得した分を `isRetroactive` 付きで保存する
 * - 一覧の取得時にもすべての指標を判定し直し、記録時の判定の取りこぼしを直す
 */
export class AwardService {
  private readonly _evaluationService = new AwardEvaluationService()

  constructor(private readonly _awardRepository: IAwardRepository) {}

  /**
   * 記録の保存後にアワードを判定して保存する
   *
   * @param categories - 記録で値が変わりうる指標
   * @returns 新しく獲得した件数
   */
  async evaluateAfterRecord(
    userId: UserId,
    categories: readonly AwardCategory[]
  ): Promise<number> {
    const initializedCount = await this.initializeIfNeeded(userId)
    if (initializedCount !== null) return initializedCount
    return this._evaluateAndSave(userId, categories, false)
  }

  /**
   * 初回判定がまだなら、これまでの記録ですべての指標を判定して保存する
   *
   * @returns 初回判定をしたときは新しく獲得した件数。済んでいれば null
   */
  async initializeIfNeeded(userId: UserId): Promise<number | null> {
    const initializedAt =
      await this._awardRepository.findAwardsInitializedAt(userId)
    if (initializedAt) return null

    const count = await this._evaluateAndSave(userId, undefined, true)
    await this._awardRepository.saveAwardsInitializedAt(
      userId,
      getCurrentDate()
    )
    return count
  }

  /**
   * バッジコレクション（獲得状況と次の目標）を取得する
   *
   * @param myUserBikeId - 指定すると、愛車ごとのアワードと次の目標をその愛車に絞る
   */
  async getAwardBook(
    userId: UserId,
    myUserBikeId?: MyUserBikeId
  ): Promise<ApiResponseAwardBook> {
    const initializedCount = await this.initializeIfNeeded(userId)
    const context = await this._loadContext(userId)
    if (initializedCount === null) {
      await this._saveNewAwards(userId, context, undefined, false)
    }
    const achieved = await this._awardRepository.findAwardsByUserId(userId)

    const userAwards = AWARD_DEFINITIONS.filter((d) => d.scope === 'USER').map(
      (definition) =>
        this._buildProgress(
          definition,
          getUserStatisticValue(definition.category, context.statistics),
          achieved.filter(
            (a) =>
              a.category === definition.category &&
              a.scopeKey === AWARD_USER_SCOPE_KEY
          )
        )
    )
    const allBikeAwards = this._buildBikeGroups(context.bikes, achieved)
    const bikeAwards = myUserBikeId
      ? allBikeAwards.filter((g) => g.myUserBikeId === myUserBikeId)
      : allBikeAwards

    const totalCount =
      userAwards.reduce((sum, p) => sum + p.totalTierCount, 0) +
      allBikeAwards.reduce(
        (sum, g) =>
          sum +
          g.categories.reduce(
            (s, p) =>
              s + (g.status === 'OWN' ? p.totalTierCount : p.achievedTierCount),
            0
          ),
        0
      )

    const latest = achieved.reduce<UserAwardRecord | null>(
      (acc, a) =>
        !acc || a.achievedAt.getTime() >= acc.achievedAt.getTime() ? a : acc,
      null
    )

    return {
      achievedCount: achieved.length,
      totalCount,
      userAwards,
      bikeAwards,
      latestAward: latest ? this._toUnlockedAward(latest, context) : null,
      nextGoal: this._selectNextGoal(userAwards, bikeAwards),
    }
  }

  /**
   * 獲得演出をまだ見ていないアワードを取得する
   *
   * @remarks
   * 記録の保存後の判定（`evaluateAfterRecord`）が失敗していても演出を取りこぼさないよう、
   * `getAwardBook` と同じく取りこぼしたアワードを判定・保存してから未確認のものを返す。
   * 記録の保存後は両方の API が同時に呼ばれるため、どちらが先に返っても演出が出るようにする
   * （同じアワードの二重保存はリポジトリが重複を読み飛ばす）。
   */
  async getUnseenAwards(userId: UserId): Promise<ApiResponseUnseenAwards> {
    const initializedCount = await this.initializeIfNeeded(userId)
    const context = await this._loadContext(userId)
    if (initializedCount === null) {
      await this._saveNewAwards(userId, context, undefined, false)
    }
    const unseen = await this._awardRepository.findUnseenAwards(userId)
    if (unseen.length === 0) return { awards: [] }

    return {
      awards: [...unseen]
        .sort(compareUnseenAwards)
        .map((a) => this._toUnlockedAward(a, context)),
    }
  }

  /**
   * 獲得したバッジの共有画像に載せる内容を作る
   *
   * @param riderName - 画像に入れるライダーの名前。入れないときは null
   * @param includesBikeName - 愛車ごとのバッジで、愛車の名前を入れるか
   * @returns ほかのユーザーのバッジ、または存在しないときは null
   *
   * @remarks
   * 愛車の名前は、獲得したときの名前を使う（あとで名前を変えたり手放したりしても、当時の名前で出す）。
   * 獲得したときの名前が残っていない古いバッジだけ、今の名前で補う。
   */
  async getShareCard(
    userId: UserId,
    userAwardId: UserAwardId,
    riderName: string | null,
    includesBikeName: boolean
  ): Promise<AwardShareCard | null> {
    const achieved = await this._awardRepository.findAwardsByUserId(userId)
    const award = achieved.find((a) => a.id === userAwardId)
    if (!award) return null

    const definition = getAwardDefinition(award.category)
    const tier = definition.tiers.find((t) => t.tier === award.tier)
    const grade = getAwardGrade(award.tier, definition.tiers.length)

    let bikeName: string | null = null
    if (award.scope === 'MY_BIKE' && includesBikeName) {
      bikeName = award.bikeNameSnapshot
      if (!bikeName) {
        const bikes = await this._awardRepository.findBikes(userId)
        bikeName =
          bikes.find((b) => b.myUserBikeId === award.myUserBikeId)?.bikeName ??
          DELETED_BIKE_NAME
      }
    }

    return {
      category: award.category,
      tier: award.tier,
      totalTierCount: definition.tiers.length,
      grade,
      gradeLabel: AWARD_GRADE_LABELS[grade],
      categoryName: definition.name,
      title: tier?.title ?? definition.name,
      description: tier?.description ?? '',
      riderName,
      bikeName,
      achievedAt: award.achievedAt,
    }
  }

  /**
   * 獲得演出を見たことを記録する
   *
   * @returns 更新した件数
   */
  async markAsSeen(
    userId: UserId,
    userAwardIds: readonly UserAwardId[]
  ): Promise<number> {
    return this._awardRepository.markAsSeen(
      userId,
      userAwardIds,
      getCurrentDate()
    )
  }

  private async _evaluateAndSave(
    userId: UserId,
    categories: readonly AwardCategory[] | undefined,
    isRetroactive: boolean
  ): Promise<number> {
    const context = await this._loadContext(userId)
    return this._saveNewAwards(userId, context, categories, isRetroactive)
  }

  private async _loadContext(userId: UserId): Promise<AwardContext> {
    const [user, bikes] = await Promise.all([
      this._awardRepository.getUserStatistics(
        userId,
        AWARD_TOURING_DISTANCE_MAX_PER_TOURING_KM
      ),
      this._awardRepository.findBikes(userId),
    ])
    return {
      statistics: {
        user,
        bikes: bikes.map((b) => ({
          myUserBikeId: b.myUserBikeId,
          isOwned: b.isOwned,
          odometerKm: b.odometerKm,
        })),
      },
      bikes,
    }
  }

  private async _saveNewAwards(
    userId: UserId,
    context: AwardContext,
    categories: readonly AwardCategory[] | undefined,
    isRetroactive: boolean
  ): Promise<number> {
    const achieved = await this._awardRepository.findAwardsByUserId(userId)
    const newAwards = this._evaluationService.evaluate({
      statistics: context.statistics,
      achievedKeys: achieved,
      categories,
    })
    if (newAwards.length === 0) return 0

    const achievedAt = getCurrentDate()
    const bikeNames = new Map(
      context.bikes.map((b) => [b.myUserBikeId, b.bikeName])
    )
    return this._awardRepository.createAwards(
      userId,
      newAwards.map((a) => ({
        category: a.category,
        tier: a.tier,
        scope: a.scope,
        scopeKey: a.scopeKey,
        myUserBikeId: a.myUserBikeId,
        bikeNameSnapshot: a.myUserBikeId
          ? (bikeNames.get(a.myUserBikeId) ?? null)
          : null,
        achievedAt,
        isRetroactive,
      }))
    )
  }

  private _buildBikeGroups(
    bikes: readonly AwardBikeSummary[],
    achieved: readonly UserAwardRecord[]
  ): ApiResponseAwardBikeGroup[] {
    const bikeDefinitions = AWARD_DEFINITIONS.filter(
      (d) => d.scope === 'MY_BIKE'
    )
    const groups: ApiResponseAwardBikeGroup[] = []

    for (const bike of bikes) {
      const bikeAchieved = achieved.filter(
        (a) => a.scope === 'MY_BIKE' && a.scopeKey === bike.myUserBikeId
      )
      // 手放した愛車は獲得済みのバッジがあるときだけ見せる
      if (!bike.isOwned && bikeAchieved.length === 0) continue

      const categories = bikeDefinitions.map((definition) =>
        this._buildProgress(
          definition,
          bike.isOwned
            ? getBikeStatisticValue(definition.category, {
                myUserBikeId: bike.myUserBikeId,
                isOwned: bike.isOwned,
                odometerKm: bike.odometerKm,
              })
            : null,
          bikeAchieved.filter((a) => a.category === definition.category)
        )
      )
      groups.push({
        scopeKey: bike.myUserBikeId,
        myUserBikeId: bike.myUserBikeId,
        bikeName: bike.bikeName,
        status: bike.isOwned ? 'OWN' : 'RELEASED',
        categories: bike.isOwned
          ? categories
          : this._keepAchievedTiers(categories),
      })
    }

    // 削除した愛車のバッジ（愛車の記録が消えてもバッジはユーザーのもの）
    const existingKeys = new Set(bikes.map((b) => b.myUserBikeId as string))
    const deletedAwards = achieved.filter(
      (a) => a.scope === 'MY_BIKE' && !existingKeys.has(a.scopeKey)
    )
    const deletedKeys = [...new Set(deletedAwards.map((a) => a.scopeKey))]
    for (const scopeKey of deletedKeys) {
      const awards = deletedAwards.filter((a) => a.scopeKey === scopeKey)
      groups.push({
        scopeKey,
        myUserBikeId: null,
        bikeName:
          awards.find((a) => a.bikeNameSnapshot)?.bikeNameSnapshot ??
          DELETED_BIKE_NAME,
        status: 'DELETED',
        categories: this._keepAchievedTiers(
          bikeDefinitions.map((definition) =>
            this._buildProgress(
              definition,
              null,
              awards.filter((a) => a.category === definition.category)
            )
          )
        ),
      })
    }

    return groups
  }

  /**
   * 獲得済みの段階だけを残す（手放した・削除した愛車のバッジ）
   *
   * @remarks
   * もう獲得できない段階は見せない。獲得した段階がない指標は指標ごと外す。
   * 格はすべての段階の数で決まるため、`totalTierCount` はそのまま残す。
   */
  private _keepAchievedTiers(
    categories: readonly ApiResponseAwardProgress[]
  ): ApiResponseAwardProgress[] {
    return categories
      .map((progress) => ({
        ...progress,
        tiers: progress.tiers.filter((t) => t.achievedAt !== null),
      }))
      .filter((progress) => progress.tiers.length > 0)
  }

  private _buildProgress(
    definition: AwardCategoryDefinition,
    currentValue: number | null,
    achieved: readonly UserAwardRecord[]
  ): ApiResponseAwardProgress {
    const achievedByTier = new Map(achieved.map((a) => [a.tier, a]))
    const nextTier: AwardNextTier | null =
      currentValue === null
        ? null
        : this._evaluationService.calculateNextTier(definition, currentValue, [
            ...achievedByTier.keys(),
          ])

    return {
      category: definition.category,
      scope: definition.scope,
      categoryName: definition.name,
      unit: definition.unit,
      currentValue,
      achievedTierCount: definition.tiers.filter((t) =>
        achievedByTier.has(t.tier)
      ).length,
      totalTierCount: definition.tiers.length,
      tiers: definition.tiers.map((t) => ({
        tier: t.tier,
        threshold: t.threshold,
        title: t.title,
        description: t.description,
        analogy: t.analogy,
        achievedAt:
          achievedByTier.get(t.tier)?.achievedAt.toISOString() ?? null,
        userAwardId: achievedByTier.get(t.tier)?.id ?? null,
      })),
      nextTier,
    }
  }

  /**
   * いちばん近い次の目標を選ぶ
   *
   * @remarks
   * 進み具合がいちばん大きいものを選び、同じなら残りが少ないものを選ぶ。
   */
  private _selectNextGoal(
    userAwards: readonly ApiResponseAwardProgress[],
    bikeAwards: readonly ApiResponseAwardBikeGroup[]
  ): ApiResponseAwardNextGoal | null {
    const candidates: ApiResponseAwardNextGoal[] = []
    const push = (
      progress: ApiResponseAwardProgress,
      bike: ApiResponseAwardBikeGroup | null
    ) => {
      if (!progress.nextTier || progress.currentValue === null) return
      if (
        progress.category === BIKE_COUNT_CATEGORY &&
        progress.nextTier.tier > 1
      ) {
        return
      }
      candidates.push({
        category: progress.category,
        scope: progress.scope,
        categoryName: progress.categoryName,
        unit: progress.unit,
        myUserBikeId: bike?.myUserBikeId ?? null,
        bikeName: bike?.bikeName ?? null,
        tier: progress.nextTier.tier,
        title: progress.nextTier.title,
        threshold: progress.nextTier.threshold,
        currentValue: progress.currentValue,
        remaining: progress.nextTier.remaining,
        progressRate: progress.nextTier.progressRate,
      })
    }
    userAwards.forEach((p) => {
      push(p, null)
    })
    bikeAwards
      .filter((g) => g.status === 'OWN')
      .forEach((g) => {
        g.categories.forEach((p) => {
          push(p, g)
        })
      })

    const firstBikeGoal = candidates.find(
      (c) => c.category === BIKE_COUNT_CATEGORY
    )
    if (firstBikeGoal) return firstBikeGoal

    return (
      [...candidates].sort(
        (a, b) => b.progressRate - a.progressRate || a.remaining - b.remaining
      )[0] ?? null
    )
  }

  /**
   * アワードを獲得したときの指標の今の値を求める
   *
   * @returns 手放した・削除した愛車のアワードなど、今の値が分からないときは null
   */
  private _getCurrentValue(
    award: UserAwardRecord,
    context: AwardContext
  ): number | null {
    if (award.scope === 'USER') {
      return getUserStatisticValue(award.category, context.statistics)
    }
    const bike = context.statistics.bikes.find(
      (b) => b.myUserBikeId === award.myUserBikeId
    )
    if (!bike?.isOwned) return null
    return getBikeStatisticValue(award.category, bike)
  }

  /**
   * 獲得演出で見せる、獲得したバッジのすぐ上の段階を求める
   *
   * @remarks
   * 次の目標を見せて、記録を続けたくなるようにする。次の場合は null にする。
   * - 最上段を獲得したとき（演出では「すべて獲得しました」を見せる）
   * - すぐ上の段階もすでに条件を満たしているとき（続けて獲得の演出が出る）
   * - 今の値が分からないとき
   * - 愛車の登録のバッジ（バイクの買い足しを勧めることになるため）
   */
  private _buildUnlockedNextTier(
    award: UserAwardRecord,
    currentValue: number | null
  ): AwardNextTier | null {
    if (currentValue === null || award.category === BIKE_COUNT_CATEGORY) {
      return null
    }
    const definition = getAwardDefinition(award.category)
    const achievedTiers = definition.tiers
      .filter((t) => t.tier <= award.tier)
      .map((t) => t.tier)
    const nextTier = this._evaluationService.calculateNextTier(
      definition,
      currentValue,
      achievedTiers
    )
    if (!nextTier || nextTier.remaining <= 0) return null
    return nextTier
  }

  private _toUnlockedAward(
    award: UserAwardRecord,
    context: AwardContext
  ): ApiResponseUnlockedAward {
    const definition = getAwardDefinition(award.category)
    const tier = definition.tiers.find((t) => t.tier === award.tier)
    const bikeName =
      award.scope === 'MY_BIKE'
        ? (context.bikes.find((b) => b.myUserBikeId === award.myUserBikeId)
            ?.bikeName ??
          award.bikeNameSnapshot ??
          DELETED_BIKE_NAME)
        : null
    const currentValue = this._getCurrentValue(award, context)

    return {
      userAwardId: award.id,
      category: award.category,
      scope: award.scope,
      categoryName: definition.name,
      unit: definition.unit,
      tier: award.tier,
      totalTierCount: definition.tiers.length,
      threshold: tier?.threshold ?? 0,
      title: tier?.title ?? definition.name,
      description: tier?.description ?? '',
      analogy: tier?.analogy ?? null,
      myUserBikeId: award.myUserBikeId,
      bikeName,
      achievedAt: award.achievedAt.toISOString(),
      isRetroactive: award.isRetroactive,
      currentValue,
      nextTier: this._buildUnlockedNextTier(award, currentValue),
    }
  }
}
