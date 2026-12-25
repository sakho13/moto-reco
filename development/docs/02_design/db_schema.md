# DBスキーマ設計

## テーブル設計

```mermaid
erDiagram
    MUser ||--|| MAuthProvider : "認証"
    MUser ||--o{ TMyBike : "所有"
    MUser ||--o| TUserQuit : "退会"
    MUser ||--o| TUserGuideTourDismissal : "使い方の案内を閉じた記録"
    MUser ||--o{ TUserNotificationEmailVerification : "通知メール確認"
    MUser ||--o{ TUserGoods : "購入グッズ"
    MUser ||--o| TUserNotificationSetting : "通知設定"
    MUser ||--o{ TNotification : "アプリ内通知"

    MCompany ||--o{ MBike : "製造"
    MCompany ||--o{ MGoodsModel : "製造"

    MBike ||--o{ MMaintenanceType : "推奨メンテナンス"
    MBike ||--o{ TUserBike : "車種"

    TUserBike ||--o{ TMyBike : "所有履歴"

    TMyBike ||--o{ TUserBikeFuel : "給油履歴"
    TMyBike ||--o{ TUserMyBikeMaintenance : "メンテナンス履歴"
    TUserMyBikeMaintenance ||--o{ TUserMyBikeMaintenanceItem : "メンテナンス項目"
    TMyBike ||--o{ TUserMyBikeMaintenanceSetting : "メンテナンス項目の設定"
    TMyBike ||--o{ TUserMyBikeMaintenanceReminder : "メンテナンス通知を送った記録"
    TUserMyBikeMaintenance ||--o{ TUserMyBikeMaintenanceReminder : "周期の起点"
    TMyBike ||--o{ TUserMyBikeInsurance : "保険（自賠責・任意保険）"
    TMyBike ||--o{ TUserMyBikeInsuranceReminder : "保険の満了通知を送った記録"
    TUserMyBikeInsurance ||--o{ TUserMyBikeInsuranceReminder : "対象の契約"
    TMyBike ||--o{ TUserBikeInspection : "車検履歴"
    TMyBike ||--o{ TUserGoods : "取り付けアクセサリ"

    MGoodsModel ||--o{ TUserGoods : "紐付け"

    MUser |o--o{ MParkingPlace : "登録した駐車場・宿泊施設"
    MUser ||--o{ TParkingPlaceReport : "駐車の報告"
    MUser ||--o{ TParkingPlaceFlag : "場所への通報"
    MParkingPlace ||--o{ TParkingPlaceReport : "置けた / 置けなかった"
    MParkingPlace ||--o{ TParkingPlaceFlag : "通報"
    TMyBike |o--o{ TParkingPlaceReport : "乗っていた愛車"

    MUser {
        string id PK
        string name
        MUserStatus status
        MUserRole role
    }

    MAuthProvider {
        string id PK
        string userId FK
        ProviderType providerType
        string externalId
    }

    MCompany {
        string id PK
        string name UK
        string nameEn
        string logoUrl
        string websiteUrl
        string country
        CompanyCategory[] categories "BIKE_MAKER / GOODS_MANUFACTURER（複数可）"
        boolean isActive
    }

    MBike {
        string id PK
        string manufacturerId FK
        string modelName
        float displacement
        int modelYear
    }

    MGoodsModel {
        string id PK
        string goodsManufacturerId FK "MCompany"
        string modelNumber
        string name
        GoodsCategory category
        string amazonAsin "購入先情報はマスタ側に集約"
        string rakutenItemId
        string officialUrl "公式サイトのグッズ解説ページURL"
        boolean isActive
    }

    TUserGoods {
        string id PK
        string userId FK
        string userMyBikeId FK "任意。取り付けたマイバイク"
        string goodsModelId FK "MGoodsModel"
        datetime purchasedAt
        int price
        string memo
    }

    MMaintenanceType {
        string id PK
        string bikeId FK
        MaintenanceType type
        int recommendedMileage
        int recommendedPeriod
    }

    TUserBike {
        string id PK
        string bikeId FK
        float displacement
        string serialNumber
    }

    TMyBike {
        string id PK
        string userId FK
        string userBikeId FK
        string nickname
        datetime purchaseDate
        EtcDeviceType etcType "NONE / ETC / ETC2。nullは未設定"
        UserBikeOwnStatus ownStatus
    }

    TUserBikeFuel {
        string id PK
        string myBikeId FK
        float amount
        int price
        int mileage
        int previousMileage
        datetime refueledAt
    }

    TUserMyBikeMaintenance {
        string id PK
        string myBikeId FK
        datetime performedAt
        int mileage
        string memo
    }

    TUserMyBikeMaintenanceItem {
        string id PK
        string maintenanceId FK
        MaintenanceType maintenanceType
        float value
    }

    TUserMyBikeMaintenanceSetting {
        string id PK
        string myBikeId FK
        MaintenanceType maintenanceType "myBikeIdと合わせて一意"
        int recommendedMileageInterval "nullは走行距離の目安なし"
        int recommendedPeriodMonths "nullは期間の目安なし"
        boolean isEnabled "falseは点検予定・通知の対象外"
    }

    TUserMyBikeMaintenanceReminder {
        string id PK
        string myBikeId FK
        MaintenanceType maintenanceType
        string maintenanceId FK "周期の起点の整備記録"
        MaintenanceReminderStage stage "UPCOMING / OVERDUE。myBikeId・maintenanceType・maintenanceIdと合わせて一意"
        string notificationId "作成したアプリ内通知。nullはアプリ内通知なし"
        datetime emailSentAt "nullはメール未送信"
        datetime createdAt
    }

    TUserMyBikeInsurance {
        string id PK
        string myBikeId FK
        InsuranceType type "COMPULSORY（自賠責）/ VOLUNTARY（任意保険）"
        date startDate "保険期間の開始日（JSTの暦日）"
        date endDate "保険期間の満了日（JSTの暦日。この日までを有効とする）"
        string insurerName "保険会社"
        string policyNumber "証明書番号（自賠責）/ 証券番号（任意保険）"
        int premium "保険料（円）"
        string coverageNote "補償内容（任意保険のみ）"
        string memo
        datetime createdAt
        datetime updatedAt
    }

    TUserMyBikeInsuranceReminder {
        string id PK
        string myBikeId FK
        string insuranceId FK
        InsuranceReminderStage stage "UPCOMING / EXPIRED。insuranceIdと合わせて一意"
        string notificationId "作成したアプリ内通知。nullはアプリ内通知なし"
        datetime emailSentAt "nullはメール未送信"
        datetime createdAt
    }

    TUserBikeInspection {
        string id PK
        string myBikeId FK
        datetime inspectionDate
        datetime expiryDate
        int mileage
    }

    TUserQuit {
        string id PK
        string userId FK "unique"
        datetime quitAt
        string quitReason
        string recoveryTokenHash "復帰用トークンのSHA-256ハッシュ"
        datetime purgeAt "退会30日後。完全削除バッチの対象判定に使用"
        UserQuitStatus status "QUIT / RECOVERED"
    }

    TUserGuideTourDismissal {
        string userId PK, FK
        datetime dismissedAt "案内を最後まで見た、またはスキップした日時"
    }

    TUserNotificationEmailVerification {
        string id PK
        string userId FK
        string email "確認待ちの通知メールアドレス"
        string tokenHash UK "確認トークンのSHA-256ハッシュ"
        datetime expiresAt "発行から24時間"
        datetime verifiedAt "確認完了日時"
        datetime revokedAt "新しい変更依頼・解除で無効化した日時"
        datetime createdAt "レート制限の判定に使用"
    }

    TUserNotificationSetting {
        string userId PK, FK
        boolean maintenanceReminderInApp "メンテナンス通知をアプリ内で知らせる"
        boolean maintenanceReminderEmail "メンテナンス通知をメールで知らせる"
        int maintenanceReminderMileageBefore "点検の何km前に知らせるか"
        int maintenanceReminderDaysBefore "点検の何日前に知らせるか"
        boolean insuranceReminderInApp "保険の満了通知をアプリ内で知らせる"
        boolean insuranceReminderEmail "保険の満了通知をメールで知らせる"
        int insuranceReminderDaysBefore "保険の満了日の何日前に知らせるか"
    }

    TNotification {
        string id PK
        string userId FK
        NotificationType type "FOLLOWED / BIKE_MAINTENANCE_REMINDER / BIKE_INSURANCE_REMINDER"
        string title
        string body
        json metadata "種類ごとの付加情報"
        boolean isRead
        datetime readAt
        datetime createdAt
    }

    MParkingPlace {
        string id PK
        ParkingPlaceKind kind "PARKING / LODGING"
        string name
        string address
        float latitude
        float longitude
        string createdByUserId FK "登録者。退会したらnull"
        boolean isAllDay "24時間出し入れできるか"
        string feeNote "料金（自由記述）"
        int capacity "台数"
        LodgingParkingLocation lodgingParkingLocation "宿泊施設のみ"
        ParkingReservation reservation "登録時の駐車の予約"
        boolean isHidden "通報が集まって非表示にしたもの"
        datetime createdAt
        datetime updatedAt
        datetime deletedAt
    }

    TParkingPlaceReport {
        string id PK
        string placeId FK
        string userId FK
        string userMyBikeId FK "愛車を消したらnull"
        float displacement "報告時の排気量"
        boolean couldPark
        ParkingFailReason[] failReasons "置けなかったときは1つ以上"
        ParkingDisplacementLimit displacementLimit
        ParkingRoominess roominess
        boolean isCovered
        ParkingSurface surface
        boolean hasEntranceStep
        ParkingPaymentType paymentType
        boolean canGroundLock
        boolean hasCamera
        ParkingReservation reservation "駐車の予約"
        string comment
        date visitedAt "訪問日（JSTの暦日）"
        datetime createdAt
    }

    TParkingPlaceFlag {
        string id PK
        string placeId FK
        string userId FK "placeIdと合わせて一意"
        ParkingPlaceFlagReason reason
        string note
        datetime resolvedAt "運営が対応した日時"
        datetime createdAt
    }

    MSystemApiKey {
        string id PK
        string name
        string keyHash UK
        string prefix
        boolean isActive
        datetime lastUsedAt
    }
```

### ETC車載器の搭載状況（TMyBike.etcType）

- `NONE`（未搭載）/ `ETC` / `ETC2`（ETC2.0）の3値。`null`は「未設定（情報なし）」を表し、`NONE`と区別する。
- ETC車載器は車両番号・所有者に紐付けてセットアップするもので、売買・譲渡時には再セットアップが必要。そのため物理的な個体（`TUserBike`）ではなく、所有者ごとの`TMyBike`で保持し、次のオーナーへ引き継がない。
- MCPの`list_bikes` / `get_touring_plan`でも返し、LLMがルートを検討するとき（スマートICの利用可否など）に使う。

### 認証方式（MAuthProvider）

- 1ユーザー（`MUser`）につき1行。`providerType`はそのユーザーが現在使う認証方式を表す。
- ユニーク制約: `(providerType, externalId)`、`userId`。
- `FIREBASE_EMAIL` / `FIREBASE_GOOGLE`は`externalId`にFirebase UIDを保存し、認証方式を切り替えると`providerType`のみ更新する（詳細は`01_domain/authorization.md`）。
- 認証時、`FIREBASE_EMAIL` / `FIREBASE_GOOGLE`のIDトークンは`externalId`が一致する行を認証方式を問わず同一ユーザーとして扱う。

### 退会・完全削除フロー（TUserQuit / MSystemApiKey）

- 退会時（`POST /api/v1/user/auth/quit`）: `MUser.status`を`INACTIVE`に、`MAuthProvider.isActive`を`false`にする論理削除を行い、`TUserQuit`を`status=QUIT`で作成する。`purgeAt`には退会日時の30日後を保存する。復帰用トークンは平文をメールにのみ埋め込み、DBには`recoveryTokenHash`（SHA-256）のみ保存する。
- 復帰時（`POST /api/v1/user/auth/recover`、非認証の公開エンドポイント）: 受け取ったトークンをハッシュ化して`recoveryTokenHash`と照合し、`purgeAt`を超過していなければ`MUser`/`MAuthProvider`を有効化し`TUserQuit.status`を`RECOVERED`にしてワンタイム化する。
- 完全削除バッチ（`POST /api/internal/purge-quit-users`、週次でGitHub Actionsから呼び出し）: `status=QUIT AND purgeAt <= now()`の`TUserQuit`を対象に、Storage実ファイル・DB（Cascade）・Firebase Authアカウントを完全に物理削除する。このAPIは`MSystemApiKey`のハッシュ照合による専用ミドルウェアで保護する（管理者専用API/UIで発行・失効を行う）。

### メンテナンス項目の設定（TUserMyBikeMaintenanceSetting）

- メンテナンス項目の名前・カテゴリ・既定の点検間隔は、DBではなく定数`MAINTENANCE_ITEMS_MASTER`（`packages/shared-types/src/domain/maintenanceItems.ts`）で持つ。
- マイバイクごとに、項目の点検間隔（km・月）と通知のオン・オフを変えられる。変えた項目だけ1行を持ち、行がない項目は既定値を使う。
- 行がある項目は、その行の点検間隔で既定値を丸ごと置き換える。`null`は「その目安なし」を表し、既定値を引き継ぐ意味ではない。行を削除すると既定に戻る。
- `isEnabled=false`の項目は、点検予定（`GET /api/v1/user-bike/bike/{id}/maintenance-schedule`）と通知の対象から外す。整備記録の登録には影響しない。
- マイバイク（TMyBike）に紐づけるため、バイクを売却しても次のオーナーには引き継がれない。
- 編集（`PUT` / `DELETE /api/v1/user-bike/bike/{id}/maintenance-settings/{maintenanceType}`）はFREE・PREMIUM・ADMINのみ。ゲストは閲覧だけできる（`PLAN_FEATURES.editMaintenanceSetting`）。
- 管理画面からは`GET /api/admin/my-bikes/{id}`（`maintenanceSettings`）で読み、`PUT` / `DELETE /api/admin/my-bikes/{id}/maintenance-settings/{maintenanceType}`で書く。入力の範囲は利用者向けAPIと同じ`MaintenanceSettingUpdateRequestSchema`で検証する。

### メンテナンスの通知（TUserNotificationSetting / TUserMyBikeMaintenanceReminder / TNotification）

- 通知するかの判定は`01_domain/bike_maintenance.md`の「メンテナンスの通知」を参照。送った記録と通知は、admin の内部バッチ（`POST /api/internal/maintenance-reminders`、毎日GitHub Actionsから呼び出し）が作る。バッチの構成は`02_design/infrastructure.md`を参照。
- `TUserNotificationSetting`はユーザーの通知設定。設定を保存したユーザーだけ1行を持ち、行がなければ既定値（定数`DEFAULT_NOTIFICATION_SETTING`）を使う。既定値はDBの`@default`には持たせない。

| 列 | 内容 | 既定 | 範囲 |
| --- | --- | --- | --- |
| `maintenanceReminderInApp` | アプリ内で知らせる | オン | – |
| `maintenanceReminderEmail` | メールで知らせる。確認済みの`MUser.notificationEmail`がある場合だけ届く | オン | – |
| `maintenanceReminderMileageBefore` | 点検の何km前に知らせるか | 500 | 100〜5,000（100刻み） |
| `maintenanceReminderDaysBefore` | 点検の何日前に知らせるか | 14 | 1〜60 |
| `insuranceReminderInApp` | 保険の満了をアプリ内で知らせる | オン | – |
| `insuranceReminderEmail` | 保険の満了をメールで知らせる。確認済みの`MUser.notificationEmail`がある場合だけ届く | オン | – |
| `insuranceReminderDaysBefore` | 保険の満了日の何日前に知らせるか | 30 | 7〜90 |

- 取得は`GET /api/v1/user/notification-settings`（行がなければ既定値を返す）、更新は`PUT /api/v1/user/notification-settings`。更新はFREE・PREMIUM・ADMINのみで、ゲストは403になる（`PLAN_FEATURES.maintenanceReminder`。保険の満了通知も同じ機能フラグで判定する）。
  - 更新のリクエストは`maintenanceReminder`と`insuranceReminder`をそれぞれ省略でき（1つ以上は必須）、省略した種類は保存済みの値（なければ既定値）のまま変えない。通知設定の画面は種類ごとにフォームを分けて送る。
- お知らせメールの停止（`POST /api/v1/user/notification-settings/unsubscribe?token=&kind=`、認証不要）は、`kind`（`maintenance`（省略時）/ `insurance`）の種類のメール列だけを`false`にする。トークンの署名には種類ごとの用途を含めるため、ほかの種類のトークンでは止められない。メンテナンス通知の用途は種類を分ける前と同じ値のまま。
- `TUserMyBikeMaintenanceReminder`はメンテナンスの通知を送った記録。マイバイク・項目・周期の起点（`maintenanceId`）・段階（`stage`）の組で1行を持ち、同じ組では二度送らない。
  - `stage`は enum `MaintenanceReminderStage`。`UPCOMING`（何km前・何日前に達した）/ `OVERDUE`（点検時期を過ぎた）。
  - `maintenanceId`は周期の起点にした前回の整備記録。その整備記録を消すと、送った記録もCascadeで消える。
  - `OVERDUE`を送るときは、同じ周期の`UPCOMING`の行も一緒に入れる。
  - `notificationId`は作成した`TNotification`のID（外部キーは張らない）。アプリ内通知を作らなかった行（アプリ内がオフ、`mode=baseline`で記録だけした行）は`null`。
  - `emailSentAt`はメールを送った日時。送っていない行は`null`。
- `TNotification`はユーザー個別のアプリ内通知。ベルと通知一覧（`/app/notifications`）に出す。
  - `type`は enum `NotificationType`。メンテナンスの通知は`BIKE_MAINTENANCE_REMINDER`で、バイク1台につき1件作る。`metadata`は`{ myUserBikeId, items: [{ type, stage }] }`。
  - 保険の満了通知は`BIKE_INSURANCE_REMINDER`で、バイク1台につき1件作る。`metadata`は`{ myUserBikeId, items: [{ insuranceId, type, stage, endDate }] }`。
  - 画面は、`metadata.myUserBikeId`があれば、`BIKE_MAINTENANCE_REMINDER`は「点検予定を見る」（`/app/my-bike/{id}`）、`BIKE_INSURANCE_REMINDER`は「保険を見る」（`/app/my-bike/{id}/insurances`）を出す。
  - `FOLLOWED`はフォロー機能（#673で廃止）の値で、今は作るコードがない。

### 保険（TUserMyBikeInsurance / TUserMyBikeInsuranceReminder）

- 保険の考え方と満了通知の判定は`01_domain/insurance.md`を参照。
- `TUserMyBikeInsurance`はマイバイクの保険の契約。自賠責保険と任意保険を`type`（enum `InsuranceType`）で分けて1つのテーブルに持つ。
  - 契約ごとに1行。更新は前の行を上書きせず、新しい行を足す（履歴として残す）。
  - `startDate`・`endDate`は`@db.Date`（JSTの暦日。APIでは`YYYY-MM-DD`）。`startDate <= endDate`。
  - 必須は`type`・`startDate`・`endDate`だけ。`coverageNote`は任意保険のときだけ入れられる。`premium`は0〜1,000,000円の整数。
  - 一覧は`(myBikeId, type, endDate)`のインデックスで満了日の新しい順に引く。マイバイクを消すとCascadeで消える。
  - ゲストは1ユーザーあたり2件まで（`GUEST_ACCOUNT_LIMITS.INSURANCE`）。
- `TUserMyBikeInsuranceReminder`は保険の満了通知を送った記録。契約（`insuranceId`）・段階（`stage`）の組で1行を持ち、同じ組では二度送らない。
  - `stage`は enum `InsuranceReminderStage`。`UPCOMING`（満了日の何日前に達した）/ `EXPIRED`（満了日を過ぎた）。
  - 契約の満了日を変えると、その契約の送った記録を消す（新しい満了日で改めて知らせる）。契約を消すとCascadeで消える。
  - `notificationId`・`emailSentAt`はメンテナンスの通知を送った記録と同じ。
- 送った記録と通知は、admin の内部バッチ（`POST /api/internal/insurance-reminders`、毎日GitHub Actionsからメンテナンスの通知に続けて呼び出し）が作る。

### 駐車場（MParkingPlace / TParkingPlaceReport / TParkingPlaceFlag）

- 考え方と判定は`01_domain/parking_place.md`を参照。
- `MParkingPlace`はユーザー全員で共有する場所。周辺検索は`(latitude, longitude)`のインデックスで四角い範囲に絞り、距離はアプリで計算する。
- 屋根や排気量の上限などの条件は`MParkingPlace`に持たない。`TParkingPlaceReport`から読み取るたびに集計する。
- `TParkingPlaceReport`は訪問1回につき1行。`displacement`は報告時の値を写しておき、愛車を消しても残す。
- `TParkingPlaceFlag`は`(placeId, userId)`で一意。`resolvedAt`が空の（運営が対応していない）通報が3人になると`MParkingPlace.isHidden`を`true`にする。

### 使い方の案内を閉じた記録（TUserGuideTourDismissal）

- 使い方の案内（吹き出しツアー）を最後まで見た、またはスキップしたユーザーだけ1行を持つ。行がなければ、未使用の機能がある間はホームで案内を出す。
- 記録（`POST /api/v1/user/guide-tour/dismiss`）は最初の日時を保持し、2回目以降は上書きしない。プロフィールの「使い方の案内を見る」からの再表示では記録しない。
- 取得は`GET /api/v1/user/guide-tour`。

### 通知メールアドレスの所有確認（TUserNotificationEmailVerification）

- 変更依頼時（`PATCH /api/v1/user/profile` で `notificationEmail` を新しいアドレスに変更）: `MUser.notificationEmail`は更新せず、確認トークンを発行して新アドレスへ確認メール（確認リンクのみ、表示名は含めない）を送る。同じユーザーの未確認トークンは`revokedAt`を設定して無効化する。
- 確認時（`POST /api/v1/user/notification-email/verify`、非認証の公開エンドポイント）: トークンをハッシュ化して照合し、未確認・未無効化・有効期限内であれば`MUser.notificationEmail`を確定し`verifiedAt`を設定してワンタイム化する。
- レート制限: 1ユーザーあたりの発行件数を`createdAt`で数え、直近1時間3件・直近24時間10件を超える依頼は拒否する。
- `notificationEmail`に`null`を指定した解除は確認なしで即時反映し、未確認トークンも無効化する。

### 定義済みテーブル

| テーブル名       | 説明                                                     | 実装状況 |
| ---------------- | -------------------------------------------------------- | -------- |
| MUser            | ユーザー情報を格納するマスターテーブル                   | ✅       |
| MAuthProvider    | 認証情報を格納するマスターテーブル（1ユーザー1行）         | ✅       |
| MCompany         | 会社マスターテーブル（バイクメーカー/グッズメーカーを`categories`で兼用。旧`MManufacturer`は#464で統合済み） | ✅       |
| MBike            | バイク車種マスターテーブル（同じシリーズでも年式別）     | ✅       |
| MMaintenanceType | 車種ごとの推奨メンテナンス間隔のマスターテーブル（テーブルのみ定義済み。データの投入経路がなく、アプリからは参照していない） | ⚠️ 未使用 |
| MGoodsModel      | グッズ型番マスターテーブル（メーカー・カテゴリ・Amazon ASIN/楽天商品IDを保持） | ✅       |
| TUserBike        | 物理的なバイクの実体（車台番号で識別）                   | ✅       |
| TUserMyBike      | ユーザー視点の「マイバイク」（所有履歴・ニックネーム等） | ✅       |
| TUserMyBikeFuelLog | マイバイクの給油履歴情報を格納するテーブル             | ✅       |
| TUserMyBikeMaintenance | マイバイクのメンテナンス履歴情報を格納するテーブル   | ✅       |
| TUserMyBikeMaintenanceItem | メンテナンス項目ごとの入力値を格納するテーブル | ✅       |
| TUserMyBikeMaintenanceSetting | マイバイクごとのメンテナンス項目の点検間隔・通知のオン・オフ | ✅       |
| TUserMyBikeMaintenanceReminder | メンテナンスの通知を送った記録（周期の起点の整備記録・段階ごとに1行） | ✅       |
| TUserMyBikeInsurance | マイバイクの保険の契約（自賠責保険・任意保険を`type`で区別。更新は行を足す） | ✅       |
| TUserMyBikeInsuranceReminder | 保険の満了通知を送った記録（契約・段階ごとに1行） | ✅       |
| TUserGoods       | ユーザーが購入したグッズ（マイバイクへの取り付けは任意）を格納するテーブル | ✅       |
| TUserQuit        | ユーザーの退会・復帰・完全削除予定日時を管理するテーブル | ✅       |
| TUserGuideTourDismissal | ユーザーが使い方の案内を閉じた日時を記録するテーブル（閉じたユーザーだけ1行） | ✅       |
| TUserNotificationEmailVerification | 通知メールアドレス変更時の所有確認トークン・送信レート制限の履歴 | ✅       |
| TUserNotificationSetting | ユーザーの通知設定（設定を保存したユーザーだけ1行。行がなければ既定値） | ✅       |
| TNotification    | ユーザー個別のアプリ内通知（ベル・通知一覧に出す）       | ✅       |
| MParkingPlace    | ユーザー全員で共有する駐車場・宿泊施設                   | ✅       |
| TParkingPlaceReport | 場所に「置けた / 置けなかった」の報告（訪問1回につき1行） | ✅       |
| TParkingPlaceFlag | 場所への通報（1つの場所につき1人1件）                    | ✅       |
| MSystemApiKey    | 内部バッチAPI保護用のシステム共通APIキーを管理するマスターテーブル | ✅       |

### 未定義テーブル（実装予定）

| テーブル名           | 説明                                               | 優先度 |
| -------------------- | -------------------------------------------------- | ------ |
| TUserBikeInspection  | マイバイクの車検履歴情報を格納するテーブル         | 🟡 中  |
| LUserSyncLog         | 同期実施情報を格納するログテーブル                 | 🟢 低  |
