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

    MCompany ||--o{ MBike : "製造"
    MCompany ||--o{ MGoodsModel : "製造"

    MBike ||--o{ MMaintenanceType : "推奨メンテナンス"
    MBike ||--o{ TUserBike : "車種"

    TUserBike ||--o{ TMyBike : "所有履歴"

    TMyBike ||--o{ TUserBikeFuel : "給油履歴"
    TMyBike ||--o{ TUserMyBikeMaintenance : "メンテナンス履歴"
    TUserMyBikeMaintenance ||--o{ TUserMyBikeMaintenanceItem : "メンテナンス項目"
    TMyBike ||--o{ TUserMyBikeMaintenanceSetting : "メンテナンス項目の設定"
    TMyBike ||--o{ TUserBikeLiability : "自賠責保険"
    TMyBike ||--o{ TUserBikeInsurance : "任意保険"
    TMyBike ||--o{ TUserBikeInspection : "車検履歴"
    TMyBike ||--o{ TUserGoods : "取り付けアクセサリ"

    MGoodsModel ||--o{ TUserGoods : "紐付け"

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

    TUserBikeLiability {
        string id PK
        string myBikeId FK
        string insuranceNumber
        datetime startDate
        datetime endDate
    }

    TUserBikeInsurance {
        string id PK
        string myBikeId FK
        string policyNumber
        datetime startDate
        datetime endDate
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
- 完全削除バッチ（`POST /api/v1/internal/purge-quit-users`、週次でGitHub Actionsから呼び出し）: `status=QUIT AND purgeAt <= now()`の`TUserQuit`を対象に、Storage実ファイル・DB（Cascade）・Firebase Authアカウントを完全に物理削除する。このAPIは`MSystemApiKey`のハッシュ照合による専用ミドルウェアで保護する（管理者専用API/UIで発行・失効を行う）。

### メンテナンス項目の設定（TUserMyBikeMaintenanceSetting）

- メンテナンス項目の名前・カテゴリ・既定の点検間隔は、DBではなく定数`MAINTENANCE_ITEMS_MASTER`（`packages/shared-types/src/domain/maintenanceItems.ts`）で持つ。
- マイバイクごとに、項目の点検間隔（km・月）と通知のオン・オフを変えられる。変えた項目だけ1行を持ち、行がない項目は既定値を使う。
- 行がある項目は、その行の点検間隔で既定値を丸ごと置き換える。`null`は「その目安なし」を表し、既定値を引き継ぐ意味ではない。行を削除すると既定に戻る。
- `isEnabled=false`の項目は、点検予定（`GET /api/v1/user-bike/bike/{id}/maintenance-schedule`）と通知の対象から外す。整備記録の登録には影響しない。
- マイバイク（TMyBike）に紐づけるため、バイクを売却しても次のオーナーには引き継がれない。
- 編集（`PUT` / `DELETE /api/v1/user-bike/bike/{id}/maintenance-settings/{maintenanceType}`）はFREE・PREMIUM・ADMINのみ。ゲストは閲覧だけできる（`PLAN_FEATURES.editMaintenanceSetting`）。
- 管理画面からは`GET /api/admin/my-bikes/{id}`（`maintenanceSettings`）で読み、`PUT` / `DELETE /api/admin/my-bikes/{id}/maintenance-settings/{maintenanceType}`で書く。入力の範囲は利用者向けAPIと同じ`MaintenanceSettingUpdateRequestSchema`で検証する。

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
| TUserGoods       | ユーザーが購入したグッズ（マイバイクへの取り付けは任意）を格納するテーブル | ✅       |
| TUserQuit        | ユーザーの退会・復帰・完全削除予定日時を管理するテーブル | ✅       |
| TUserGuideTourDismissal | ユーザーが使い方の案内を閉じた日時を記録するテーブル（閉じたユーザーだけ1行） | ✅       |
| TUserNotificationEmailVerification | 通知メールアドレス変更時の所有確認トークン・送信レート制限の履歴 | ✅       |
| MSystemApiKey    | 内部バッチAPI保護用のシステム共通APIキーを管理するマスターテーブル | ✅       |

### 未定義テーブル（実装予定）

| テーブル名           | 説明                                               | 優先度 |
| -------------------- | -------------------------------------------------- | ------ |
| TUserBikeLiability   | マイバイクの自賠責履歴情報を格納するテーブル       | 🟡 中  |
| TUserBikeInsurance   | マイバイクの任意保険履歴情報を格納するテーブル     | 🟡 中  |
| TUserBikeInspection  | マイバイクの車検履歴情報を格納するテーブル         | 🟡 中  |
| LUserSyncLog         | 同期実施情報を格納するログテーブル                 | 🟢 低  |
