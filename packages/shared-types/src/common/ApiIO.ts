import type { ProviderType } from '../domain/authprovider'
import type { AwardCategory, AwardScope, AwardUnit } from '../domain/award'
import type { EtcDeviceType } from '../domain/bike'
import type { GoodsCategory } from '../domain/goods'
import type {
  MaintenanceCategory,
  MaintenanceType,
} from '../domain/maintenance'
import type { MaintenanceLogItem } from '../domain/maintenanceLog'
import type {
  MaintenanceScheduleBasis,
  MaintenanceScheduleStatus,
} from '../domain/maintenanceSchedule'
import type {
  TouringPlanRouteType,
  TouringPlanSpotType,
} from '../domain/touringPlanSpot'
import type { UserPlan } from '../domain/user'

export type SuccessResponse<T> = {
  status: 'success'
  data: T
  message?: string
}

export type ErrorResponse<T = unknown> = {
  status: 'error'
  errorCode: ErrorCode
  message: string
  details?: T
}

export const ErrorCodeMap = {
  INVALID_REQUEST: 'INVALID_REQUEST',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  AUTH_FAILED: 'AUTH_FAILED',
  FORBIDDEN: 'FORBIDDEN',
  USER_NOT_REGISTERED: 'USER_NOT_REGISTERED',
  GUEST_EXPIRED: 'GUEST_EXPIRED',
  USER_QUIT: 'USER_QUIT',
  NOT_FOUND: 'NOT_FOUND',
  TOO_MANY_REQUESTS: 'TOO_MANY_REQUESTS',
  SERVER_ERROR: 'SERVER_ERROR',
} as const

export type ErrorCode = keyof typeof ErrorCodeMap

// エラーコードとHTTPステータスコードのマッピング
export const ErrorCodeToHttpStatus = {
  INVALID_REQUEST: 400,
  VALIDATION_ERROR: 400,
  AUTH_FAILED: 401,
  FORBIDDEN: 403,
  USER_NOT_REGISTERED: 403,
  GUEST_EXPIRED: 401,
  USER_QUIT: 403,
  NOT_FOUND: 404,
  TOO_MANY_REQUESTS: 429,
  SERVER_ERROR: 500,
} as const satisfies Record<ErrorCode, number>

// HTTPステータスコードの型
export type HttpStatusCode = (typeof ErrorCodeToHttpStatus)[ErrorCode]

// ヘルパー関数: エラーコードから対応するHTTPステータスコードを取得
export function getHttpStatusFromErrorCode(errorCode: ErrorCode): number {
  return ErrorCodeToHttpStatus[errorCode]
}

export type UserRole = 'ADMIN' | 'USER' | 'GUEST'

export type ApiResponseUserProfile = {
  userId: string
  name: string
  notificationEmail: string | null
  /** 所有確認待ちの通知メールアドレス（確認メールのリンクから確認すると notificationEmail に反映される） */
  pendingNotificationEmail: string | null
  role: UserRole
  /** 料金プラン。GUEST / ADMIN は null */
  plan: UserPlan | null
}

export type ApiResponseGuideTour = {
  /** 使い方の案内を最後まで見た、またはスキップした日時（ISO 8601）。閉じていなければ null */
  dismissedAt: string | null
}

export type ApiResponseUserPlanHistory = {
  id: string
  plan: UserPlan
  changedAt: string
  changedByName: string
  reason: string | null
}[]

/** 通知メールアドレスの所有確認完了 */
export type ApiResponseNotificationEmailVerify = {
  notificationEmail: string
}

/** お知らせメールの停止は完了メッセージのみを返す（非認証の公開エンドポイントのため個人情報は含めない） */
export type ApiResponseNotificationUnsubscribe = Record<string, never>

/**
 * 退会処理完了時のレスポンス
 *
 * @remarks
 * 復帰用トークンは無認証で退会アカウントを復帰できるため、レスポンスには含めず
 * 案内メールでのみ届ける（ブラウザ履歴やログに平文が残らないようにする）。
 */
export type ApiResponseUserQuit = Record<string, never>

/** 復帰処理も完了メッセージのみを返す（非認証の公開エンドポイントのため個人情報は含めない） */
export type ApiResponseUserRecover = Record<string, never>

/** 認証方式切り替え結果（switched は DB の認証方式が変わったかどうか） */
export type ApiResponseUserAuthProviderSwitch = {
  providerType: ProviderType
  switched: boolean
}

export type ApiResponseManufacturer = {
  manufacturers: {
    manufacturerId: string
    name: string
    nameEn: string
    country: string
  }[]
}

export type ApiResponseBikeSearch = {
  bikes: {
    bikeId: string
    manufacturerId: string
    manufacturer: string
    modelName: string
    displacement: number
    modelYear: number
  }[]
}

export type ApiResponseGoodsManufacturer = {
  manufacturers: {
    goodsManufacturerId: string
    name: string
    nameEn: string | null
  }[]
}

export type ApiResponseGoodsModelSearch = {
  models: {
    goodsModelId: string
    goodsManufacturerId: string
    manufacturerName: string
    modelNumber: string
    name: string
    category: GoodsCategory
    amazonUrl: string | null
    rakutenUrl: string | null
    officialUrl: string | null
  }[]
}

export type ApiResponseUserGoodsDetail = {
  userGoodsId: string
  userMyBikeId: string | null
  purchasedAt: string | null
  price: number | null
  memo: string | null
  goodsModelId: string
  goodsManufacturerId: string
  manufacturerName: string
  modelNumber: string
  modelName: string
  category: GoodsCategory
  amazonUrl: string | null
  rakutenUrl: string | null
  officialUrl: string | null
  createdAt: string
  updatedAt: string
}

export type ApiResponseUserGoodsList = ApiResponseUserGoodsDetail[]

export type ApiResponseUserBikeRegister = {
  userBikeId: string
  myUserBikeId: string
}

export type ApiResponseUserBikeList = {
  bikes: {
    userBikeId: string
    myUserBikeId: string
    manufacturerName: string | null
    bikeId: string | null
    modelName: string | null
    nickname: string | null
    purchaseDate: string | null
    purchasePrice: number | null
    purchaseMileage: number | null
    etcType: EtcDeviceType | null
    totalMileage: number
    displacement: number
    modelYear: number | null
    createdAt: string
    updatedAt: string
    fuelLogCount: number
    touringCount: number
    maintenanceLogCount: number
  }[]
}

export type ApiResponseUserBikeDetail = {
  userBikeId: string
  myUserBikeId: string
  manufacturerName: string | null
  bikeId: string | null
  modelName: string | null
  nickname: string | null
  purchaseDate: string | null
  purchasePrice: number | null
  purchaseMileage: number | null
  etcType: EtcDeviceType | null
  totalMileage: number
  displacement: number
  modelYear: number | null
  createdAt: string
  updatedAt: string
  fuelLogCount: number
  touringCount: number
  maintenanceLogCount: number
}

export type ApiResponsePublicBikeList = {
  bikes: {
    myUserBikeId: string
    manufacturerName: string | null
    modelName: string | null
    nickname: string | null
    displacement: number
    modelYear: number | null
    totalMileage: number
    updatedAt: string
  }[]
}

export type ApiResponseFuelLogDetail = {
  fuelLogId: string
  refueledAt: string
  mileage: number
  previousMileage: number
  amount: number
  totalPrice: number
  memo: string | null
  isFullTank: boolean // 満タン給油かどうか（false: 継ぎ足し給油）
  fuelEfficiency: number | null // km/L (継ぎ足し給油、または計算不可の場合はnull)
  pricePerLiter: number | null // 円/L (給油量0の場合はnull)
  touringId: string | null // ツーリングID
  touringTitle: string | null // ツーリングタイトル
}

export type ApiResponseFuelLogList = ApiResponseFuelLogDetail[]

export type ApiResponseMaintenanceLogDetail = {
  maintenanceLogId: string
  performedAt: string
  mileage: number
  memo: string | null
  items: MaintenanceLogItem[]
}

export type ApiResponseMaintenanceLogList = ApiResponseMaintenanceLogDetail[]

/**
 * 点検予定（メンテナンス項目1件分）
 *
 * @remarks
 * マイバイクの設定を反映した点検間隔（`recommendedMileageInterval` /
 * `recommendedPeriodMonths`）と直近の整備記録から算出する。
 */
export type ApiResponseMaintenanceScheduleItem = {
  type: MaintenanceType
  category: MaintenanceCategory
  typeName: string
  categoryName: string
  /** 採用した基準。算出不能（記録なし・推奨間隔未設定）の場合は null */
  basis: MaintenanceScheduleBasis | null
  /** 残り走行距離（km）。basisが MILEAGE の場合のみ non-null。超過時は負値 */
  remainingMileage: number | null
  /** 次回予定日（ISO 8601形式）。basisが PERIOD の場合のみ non-null */
  dueDate: string | null
  /** 次回予定日までの残り日数。basisが PERIOD の場合のみ non-null。超過時は負値 */
  remainingDays: number | null
  /** 算出根拠となった直近の整備記録。記録がない場合は null */
  lastRecord: {
    performedAt: string
    mileage: number
  } | null
  status: MaintenanceScheduleStatus
}

/** 残りが少ない順（＝到来が早い順）に並んだ点検予定一覧 */
export type ApiResponseMaintenanceScheduleList =
  ApiResponseMaintenanceScheduleItem[]

export type ApiResponsePhotoDetail = {
  photoId: string
  photoUrl: string
  storagePath: string
  memo: string | null
  takenAt: string
}

export type ApiResponseTouringPhotoList = ApiResponsePhotoDetail[]
export type ApiResponseSpotPhotoList = ApiResponsePhotoDetail[]
/** ツーリング内の写真のあるスポットごとの写真。写真のないスポットは含まない */
export type ApiResponseTouringSpotPhotoList = {
  spotId: string
  photos: ApiResponsePhotoDetail[]
}[]
export type ApiResponseBikePhotoList = ApiResponsePhotoDetail[]

export type ApiResponsePhotoUploadUrl = {
  signedUploadUrl: string
  photoPath: string
  /** アップロード先へのHTTPメソッド。Storage Emulatorは署名付きURLでの書き込みに対応していないため、開発環境ではPOSTになる */
  uploadMethod: 'PUT' | 'POST'
}[]

/** マイフォト（ユーザーの全写真を横断した一元ギャラリー）の1件 */
export type ApiResponseUserPhotoDetail = ApiResponsePhotoDetail & {
  attachments: (
    | { type: 'TOURING'; touringId: string }
    | { type: 'SPOT'; spotId: string }
    | { type: 'BIKE'; myUserBikeId: string }
  )[]
}

export type ApiResponseUserPhotoList = ApiResponseUserPhotoDetail[]

export type ApiResponseBikeHistoryItem =
  | {
      type: 'FUEL_LOG'
      occurredAt: string
      fuelLog: ApiResponseFuelLogDetail
    }
  | {
      type: 'TOURING'
      occurredAt: string
      touring: ApiResponseTouringDetail
    }

export type ApiResponseBikeHistoryList = ApiResponseBikeHistoryItem[]

export type ApiResponseAllBikesHistoryItem = ApiResponseBikeHistoryItem & {
  bikeId: string
  bikeName: string
}

export type ApiResponseAllBikesHistoryList = ApiResponseAllBikesHistoryItem[]

export type ApiResponseTouringDetail = {
  touringId: string
  touringPlanId: string | null
  title: string
  startDate: string
  endDate: string
  startMileage: number | null
  endMileage: number | null
  startLatitude: number | null
  startLongitude: number | null
  endLatitude: number | null
  endLongitude: number | null
  status: 'STARTED' | 'COMPLETED'
  fuelLogIds: string[]
}

/** ツーリング一覧の各行に道のりを描くための、地点ごとの要約（走行順） */
export type ApiResponseTouringStop = {
  type: 'SPOT' | 'BREAK'
  isSkipped: boolean
  hasArrived: boolean
  latitude: number | null
  longitude: number | null
}

export type ApiResponseTouringListItem = ApiResponseTouringDetail & {
  stops: ApiResponseTouringStop[]
}

export type ApiResponseTouringList = ApiResponseTouringListItem[]

export type ApiResponsePublicTouringList = {
  tourings: {
    touringId: string
    title: string
    startDate: string
    endDate: string
    startMileage: number | null
    endMileage: number | null
    status: 'STARTED' | 'COMPLETED'
  }[]
}

export type MopedTestAnswerOption = 'true' | 'false'

export type ApiResponseMopedTestQuestion = {
  questionId: string
  statement: string
  category: string
  correctAnswer: MopedTestAnswerOption
  explanation: string
  imagePath?: string
}

export type ApiResponseMopedTestQuestionSet = {
  title: string
  version: string
  questionCount: number
  passScore: number
  questions: ApiResponseMopedTestQuestion[]
}

export type ApiResponseOngoingTouring = {
  touring: ApiResponseTouringDetail | null
}

export type ApiResponseBikeOngoingTouring = {
  myUserBikeId: string
  ongoingTouring: ApiResponseTouringDetail | null
}

export type ApiResponseBikesOngoingTourings = {
  bikes: ApiResponseBikeOngoingTouring[]
}

export type ApiResponseSpotDetail = {
  spotId: string
  touringId: string
  type: 'SPOT' | 'BREAK'
  name: string | null
  memo: string | null
  latitude: number | null
  longitude: number | null
  // プラン由来の参考予定値（プランから開始した場合にコピーされる。常にこの意味）
  plannedArrivalAt: string | null
  plannedDepartureAt: string | null
  // 実績（常にこの意味。statusに関わらず固定）
  arrivedAt: string | null
  departedAt: string | null
  isSkipped: boolean
  skippedAt: string | null
  sortOrder: number
}

export type ApiResponseSpotList = ApiResponseSpotDetail[]

// ツーリングプランの出発地・目的地（共通）
export type ApiResponseTouringPlanLocation = {
  touringPlanSpotId: string
  latitude: number | null
  longitude: number | null
  name: string | null
  memo: string | null
  plannedArrivalOffsetMinutes: number | null
  plannedDepartureOffsetMinutes: number | null
  stayMinutes: number | null
  travelMinutesFromPrev: number | null
  routeTypeFromPrev: TouringPlanRouteType | null
}

export type ApiResponseTouringPlanDetail = {
  touringPlanId: string
  title: string
  createdAt: string
  updatedAt: string
  startLocation: ApiResponseTouringPlanLocation | null
  destinationLocation: ApiResponseTouringPlanLocation | null
  // このプランから開始されたツーリングのID一覧
  touringIds: string[]
}

export type ApiResponseTouringPlanEndpoint = {
  latitude: number | null
  longitude: number | null
  name: string | null
}

export type ApiResponseTouringPlanStop = {
  type: 'SPOT' | 'BREAK'
  latitude: number | null
  longitude: number | null
}

export type ApiResponseTouringPlanListItem = {
  touringPlanId: string
  title: string
  createdAt: string
  updatedAt: string
  start: ApiResponseTouringPlanEndpoint | null
  destination: ApiResponseTouringPlanEndpoint | null
  // 経由地と休憩を順番に並べたもの
  stops: ApiResponseTouringPlanStop[]
  // 出発から目的地（未設定なら最後の地点の出発）までの予定分数。移動時間が未入力の区間があるとnull
  plannedMinutes: number | null
  // このプランから開始されたツーリングの件数
  touringCount: number
}

export type ApiResponseTouringPlanList = ApiResponseTouringPlanListItem[]

export type ApiResponseTouringPlanSpotDetail = {
  touringPlanSpotId: string
  touringPlanId: string
  type: TouringPlanSpotType
  name: string | null
  memo: string | null
  latitude: number | null
  longitude: number | null
  plannedArrivalOffsetMinutes: number | null
  plannedDepartureOffsetMinutes: number | null
  stayMinutes: number | null
  travelMinutesFromPrev: number | null
  routeTypeFromPrev: TouringPlanRouteType | null
  sortOrder: number
}

// GET /spots はSTART/DESTINATION込みの統合順序リストを返す
export type ApiResponseTouringPlanSpotList = ApiResponseTouringPlanSpotDetail[]

export type ApiResponseFuelInsight = {
  averageFuelEfficiency: number | null
  averageAmount: number | null
  averageTotalPrice: number | null
  averagePricePerLiter: number | null
  minPricePerLiter: number | null
  maxPricePerLiter: number | null
}

// 通知タイプ
export type NotificationType =
  'FOLLOWED' | 'BIKE_MAINTENANCE_REMINDER' | 'BIKE_INSURANCE_REMINDER'

// アナウンスタイプ
export type AnnouncementType = 'SYSTEM_MAINTENANCE' | 'RELEASE_ANNOUNCEMENT'

// アナウンスステータス
export type AnnouncementStatus = 'DRAFT' | 'PUBLISHED' | 'EXPIRED'

// ユーザー個別通知
export type ApiResponseNotificationItem = {
  notificationId: string
  type: NotificationType
  title: string
  body: string
  metadata: Record<string, unknown> | null
  isRead: boolean
  readAt: string | null
  createdAt: string
}

export type ApiResponseNotificationList = {
  notifications: ApiResponseNotificationItem[]
  total: number
  page: number
}

export type ApiResponseNotificationUnreadCount = {
  count: number
}

// システムアナウンス (一般ユーザー向け)
export type ApiResponseAnnouncementItem = {
  announcementId: string
  type: AnnouncementType
  title: string
  body: string
  version: string | null
  publishedAt: string
  isRead: boolean
}

export type ApiResponseAnnouncementList = {
  announcements: ApiResponseAnnouncementItem[]
}

// システムアナウンス (管理者向け)
export type ApiResponseAdminAnnouncementItem = {
  announcementId: string
  type: AnnouncementType
  title: string
  body: string
  version: string | null
  status: AnnouncementStatus
  scheduledAt: string | null
  publishedAt: string | null
  readCount: number
  createdAt: string
  updatedAt: string
}

export type ApiResponseAdminAnnouncementList = {
  announcements: ApiResponseAdminAnnouncementItem[]
}

export type ApiResponseAdminAnnouncementDetail =
  ApiResponseAdminAnnouncementItem

// リリースノート (公開ページ向け)
export type ApiResponseReleaseNoteItem = {
  announcementId: string
  version: string
  title: string
  body: string
  publishedAt: string
}

export type ApiResponseReleaseNoteList = {
  releaseNotes: ApiResponseReleaseNoteItem[]
}

// アワード（バッジ）の段階1つ分
export type ApiResponseAwardTier = {
  tier: number
  threshold: number
  title: string
  description: string
  analogy: string | null
  achievedAt: string | null // 獲得していなければ null
  userAwardId: string | null // 獲得したバッジのID（共有画像の取得に使う）。獲得していなければ null
}

// 指標1つ分のアワードの進み具合
export type ApiResponseAwardProgress = {
  category: AwardCategory
  scope: AwardScope
  categoryName: string
  unit: AwardUnit
  currentValue: number | null // 削除した愛車など、今の値が分からないときは null
  achievedTierCount: number
  totalTierCount: number // 指標の段階の数（手放した・削除した愛車でも、tiers に残る数ではなくすべての段階の数）
  tiers: ApiResponseAwardTier[] // 手放した・削除した愛車では、獲得済みの段階だけ
  nextTier: ApiResponseAwardNextTier | null // すべて獲得済み、または今の値が分からないときは null
}

// 次に獲得できる段階
export type ApiResponseAwardNextTier = {
  tier: number
  threshold: number
  title: string
  remaining: number // あといくつで獲得できるか
  progressRate: number // 前の段階から次の段階までの進み具合（0〜1）
}

// 愛車ごとのアワードの状態
// - OWN: 所有中
// - RELEASED: 売却・譲渡・廃車済み（獲得済みのバッジは残り、新しいバッジは付かない）
// - DELETED: 愛車を削除済み（獲得済みのバッジだけ残る）
export type AwardBikeStatus = 'OWN' | 'RELEASED' | 'DELETED'

// 愛車1台分のアワード
export type ApiResponseAwardBikeGroup = {
  scopeKey: string
  myUserBikeId: string | null // 削除した愛車は null
  bikeName: string
  status: AwardBikeStatus
  categories: ApiResponseAwardProgress[]
}

// 獲得したアワード1件分（獲得演出・最新のバッジで使う）
export type ApiResponseUnlockedAward = {
  userAwardId: string
  category: AwardCategory
  scope: AwardScope
  categoryName: string
  unit: AwardUnit
  tier: number
  totalTierCount: number
  threshold: number
  title: string
  description: string
  analogy: string | null
  myUserBikeId: string | null
  bikeName: string | null // 愛車ごとのアワードの愛車名
  achievedAt: string
  isRetroactive: boolean // 初回判定でこれまでの記録から獲得したか
  currentValue: number | null // 今の値。手放した・削除した愛車など、分からないときは null
  nextTier: ApiResponseAwardNextTier | null // このバッジのすぐ上の段階。最上段、もう獲得できる、次の目標に選ばない指標のときは null
}

// いちばん近い次の目標
export type ApiResponseAwardNextGoal = {
  category: AwardCategory
  scope: AwardScope
  categoryName: string
  unit: AwardUnit
  myUserBikeId: string | null
  bikeName: string | null
  tier: number
  title: string
  threshold: number
  currentValue: number
  remaining: number
  progressRate: number
}

// GET /api/v1/awards
export type ApiResponseAwardBook = {
  achievedCount: number // 獲得したバッジの数（愛車ごとのバッジは台数分数える）
  totalCount: number // 獲得できるバッジの数（ユーザー単位 + 所有中・獲得済みの愛車の分）
  userAwards: ApiResponseAwardProgress[]
  bikeAwards: ApiResponseAwardBikeGroup[]
  latestAward: ApiResponseUnlockedAward | null
  nextGoal: ApiResponseAwardNextGoal | null
}

// GET /api/v1/awards/unseen
export type ApiResponseUnseenAwards = {
  awards: ApiResponseUnlockedAward[]
}

// POST /api/v1/awards/seen
export type ApiResponseAwardSeen = {
  updatedCount: number
}
