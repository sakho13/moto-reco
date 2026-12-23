# GCPインフラ構成

motorecoの本番インフラ（GCP）の構成リファレンスです。

> AWSからGCPへ移管済み（2026年3月）。

---

## プロジェクト情報

| 項目 | 値 |
|------|-----|
| GCPプロジェクトID | `${GCP_PROJECT_ID}` |
| 主要リージョン | `asia-northeast1`（東京） |

---

## アーキテクチャ概要

```
┌─────────────────────────────────────────────────────────────────┐
│  GitHub Actions (.github/workflows/)                             │
└────────────────────┬────────────────────────────────────────────┘
                     │ OIDC認証
                     ▼
┌─────────────────────────────────────────────────────────────────┐
│  Workload Identity Federation                                    │
│  Pool: github / Provider: github-provider                        │
│  Service Account: github-actions@${GCP_PROJECT_ID}.iam.gserviceaccount.com │
└──────────────┬──────────────────────────────┬───────────────────┘
               │                              │
               ▼                              ▼
┌──────────────────────┐      ┌───────────────────────────────────┐
│  Artifact Registry   │      │  Cloud Run                         │
│  motoreco-web        │ ───> │  Service: motoreco-web             │
│  motoreco-migration  │      │  Job: motoreco-migration           │
└──────────────────────┘      └──────────────────┬────────────────┘
                                                  │ Cloud SQL Proxy（コンテナ内）
                                                  ▼
                               ┌──────────────────────────────────┐
                               │  Cloud SQL                        │
                               │  motoreco-db                      │
                               │  PostgreSQL 17 / db-g1-small      │
                               └──────────────────────────────────┘

                               ┌──────────────────────────────────┐
                               │  Secret Manager                   │
                               │  database-url                     │
                               │  firebase-private-key             │
                               │  firebase-project-id              │
                               │  firebase-client-email            │
                               └──────────────────────────────────┘
```

---

## GCPリソース一覧

### Cloud Run Service

| 項目 | 値 |
|------|-----|
| サービス名 | `motoreco-web` |
| リージョン | `asia-northeast1` |
| CPU | 1 vCPU |
| メモリ | 512 MiB |
| 最小インスタンス | 0 |
| 最大インスタンス | 10 |
| タイムアウト | 300秒 |
| 同時実行 | 80 |
| 認証 | 未認証許可（public） |

**環境変数（平文）**

| 変数名 | 値 |
|--------|-----|
| `NODE_ENV` | `production` |
| `WEB_PORT` | `3000` |
| `NEXT_PUBLIC_USE_FIREBASE_EMULATOR` | `false` |
| `NEXT_PUBLIC_FIREBASE_*` | GitHub Secretsからビルド時注入 |

**シークレット（Secret Manager経由）**

| 変数名 | Secret名 |
|--------|----------|
| `DATABASE_URL` | `database-url` |
| `FIREBASE_PRIVATE_KEY` | `firebase-private-key` |
| `FIREBASE_PROJECT_ID` | `firebase-project-id` |
| `FIREBASE_CLIENT_EMAIL` | `firebase-client-email` |

---

### Cloud Run Service（管理画面）

`motoreco-admin` へのアクセスは、次の順に制限する。

| 段階 | 場所 | 内容 |
|------|------|------|
| 1. IAP | コンテナの手前 | 許可したGoogleアカウントとサービスアカウントだけを通す。カスタムドメインとCloud RunのデフォルトURLの両方が対象 |
| 2. IP制限 | `apps/admin/proxy.ts` | Secret Managerの`admin-allowed-ips`にあるIPだけを通す。`/api/internal`は対象外 |
| 3. アプリの認証 | 各API | `/api/admin`はFirebase IDトークンとADMINロール、`/api/internal`はシステムAPIキー |

ヘッダーの使い分けは次のとおり。IAPは`Authorization`と`Proxy-Authorization`を自身の認証情報として処理する。

| 呼び出し元 | IAPの認証 | アプリの認証 |
|-----------|----------|-------------|
| ブラウザ（管理画面） | IAPのCookie | `X-Firebase-Id-Token: <Firebase IDトークン>` |
| GitHub Actions（内部バッチ） | `Proxy-Authorization: Bearer <アクセストークン>` | `Authorization: Bearer <システムAPIキー>` |

- GitHub Actionsのアクセストークンは、Workload Identity Federationで`github-actions`のサービスアカウントとして発行する。スコープは`openid`と`https://www.googleapis.com/auth/userinfo.email`だけにする。
- `deploy-gcp-production.yml`では`--allow-unauthenticated`も`--iap`も指定しない。公開設定とIAPの設定は、サービス側の現在の値が維持される。

**IAPの有効化手順**（リポジトリ管理者がこの順に行う）

1. IAP対応の変更をリリースし、`develop`を`main`に反映する。定期実行のワークフローは`main`のものが使われるため、先に有効化すると定期バッチが失敗する。
2. `maintenance-reminders.yml`を`mode=dryRun`で手動実行し、成功することを確かめる。
3. IAP APIを有効にする。

   ```bash
   gcloud services enable iap.googleapis.com --project=${GCP_PROJECT_ID}
   ```

4. Cloud Consoleで`motoreco-admin`の「セキュリティ」タブを開き、「認証が必要」と「Identity-Aware Proxy（IAP）」を選んで保存する。組織に属さないプロジェクトでは、OAuthクライアントを自動作成するために初回の有効化をConsoleで行う。
5. 同じタブのIAPで「ポリシーを編集」から「IAPで構成」を開き、OAuthの同意画面とクライアントを用意する。
   - 同意画面の対象は「外部」にする。Firebase AuthenticationのGoogleログイン用に同意画面がすでにある場合は、その対象を確かめる。
   - 「認証情報を自動生成」でOAuthクライアントを作る。
   - 同意画面の公開ステータスが「テスト中」のときは、管理者のGoogleアカウントをテストユーザーに入れる。
6. 管理者とサービスアカウントにアクセス権を付ける。

   ```bash
   for MEMBER in \
     "user:<管理者のGoogleアカウント>" \
     "serviceAccount:github-actions@${GCP_PROJECT_ID}.iam.gserviceaccount.com"; do
     gcloud iap web add-iam-policy-binding \
       --member="${MEMBER}" \
       --role=roles/iap.httpsResourceAccessor \
       --region=asia-northeast1 \
       --resource-type=cloud-run \
       --service=motoreco-admin
   done
   ```

7. `allUsers`の`roles/run.invoker`が残っていれば削除する。残っていると、IAPを無効にしたときに公開状態へ戻る。

   ```bash
   gcloud run services get-iam-policy motoreco-admin --region=asia-northeast1
   gcloud run services remove-iam-policy-binding motoreco-admin \
     --region=asia-northeast1 \
     --member=allUsers \
     --role=roles/run.invoker
   ```

8. 動作を確かめる。
   - 未ログインのブラウザで、カスタムドメインとデフォルトURLのどちらを開いてもGoogleのログイン画面になる。
   - 許可したアカウントで、管理画面のログイン・一覧表示・更新ができる。「Forbidden」だけが表示されるときは、2段目のIP制限で拒否されている。IAPを通した後の`X-Forwarded-For`の末尾が接続元のIPかを確かめる。
   - `maintenance-reminders.yml`の`mode=dryRun`が成功する。
9. 次のリリース後に、IAPが有効のままであることを確かめる。

   ```bash
   gcloud run services describe motoreco-admin --region=asia-northeast1 | grep -i iap
   ```

手順4〜8は、定期バッチの実行時刻（毎日08:00 JST、毎週月曜04:00 JST）をまたがないように続けて行う。

**切り戻し**

IAPを無効にし、公開設定を戻す。IP制限とアプリの認証は有効のまま残る。

```bash
gcloud run services update motoreco-admin --region=asia-northeast1 --no-iap
gcloud run services add-iam-policy-binding motoreco-admin \
  --region=asia-northeast1 \
  --member=allUsers \
  --role=roles/run.invoker
```

---

### Cloud Run Jobs

| 項目 | 値 |
|------|-----|
| ジョブ名 | `motoreco-migration` |
| リージョン | `asia-northeast1` |
| CPU | 1 vCPU |
| メモリ | 512 MiB |
| タイムアウト | 10分 |
| リトライ | 0回 |
| 実行内容 | `pnpm prisma migrate deploy` |

---

### Cloud SQL

| 項目 | 値 |
|------|-----|
| インスタンス名 | `motoreco-db` |
| エンジン | PostgreSQL 17 |
| マシンタイプ | db-g1-small（共有vCPU、1.7GB RAM） |
| ストレージ | SSD 20GB（自動拡張、上限100GB） |
| ゾーン | シングルゾーン（asia-northeast1-a） |
| 接続 | パブリックIP / SSL必須 |
| バックアップ | 自動（7日間保持）/ PITR有効 |
| バックアップ時間帯 | 17:00-18:00 UTC（JST 02:00-03:00） |

アプリケーションからは **Cloud SQL Proxy**（コンテナ内に同梱）経由で `localhost:5432` に接続する。

---

### Artifact Registry

| リポジトリ名 | 用途 |
|------------|------|
| `motoreco-web` | Webアプリ（Next.js）イメージ |
| `motoreco-migration` | DBマイグレーション用イメージ |

リージョン: `asia-northeast1`
イメージパス: `asia-northeast1-docker.pkg.dev/${GCP_PROJECT_ID}/<リポジトリ名>/<イメージ名>:<タグ>`

---

### Secret Manager

| シークレット名 | 内容 |
|--------------|------|
| `database-url` | PostgreSQL接続文字列（Cloud SQLパブリックIP経由） |
| `firebase-private-key` | Firebase Admin SDK秘密鍵（JSON） |
| `firebase-project-id` | Firebase Project ID |
| `firebase-client-email` | Firebase Client Email |

---

### Workload Identity Federation

GitHub ActionsからGCPへのキーレス認証に使用。

| 項目 | 値 |
|------|-----|
| Pool | `github` |
| Provider | `github-provider` |
| Issuer | `https://token.actions.githubusercontent.com` |
| Service Account | `github-actions@${GCP_PROJECT_ID}.iam.gserviceaccount.com` |

**Service Accountの権限**

| ロール | 用途 |
|--------|------|
| `roles/run.admin` | Cloud Runデプロイ |
| `roles/artifactregistry.writer` | イメージプッシュ |
| `roles/secretmanager.secretAccessor` | シークレット取得 |
| `roles/iam.serviceAccountUser` | Service Account実行 |
| `roles/logging.viewer` | ログ閲覧 |

---

## GitHub Secrets

GitHubリポジトリの Settings > Secrets and variables > Actions で設定。

| Secret名 | 説明 |
|---------|------|
| `GCP_WORKLOAD_IDENTITY_PROVIDER` | `projects/<PROJECT_NUMBER>/locations/global/workloadIdentityPools/github/providers/github-provider` |
| `GCP_SERVICE_ACCOUNT` | `github-actions@${GCP_PROJECT_ID}.iam.gserviceaccount.com` |
| `PROD_FIREBASE_API_KEY` | Firebase API Key |
| `PROD_FIREBASE_AUTH_DOMAIN` | Firebase Auth Domain |
| `PROD_FIREBASE_PROJECT_ID` | Firebase Project ID |
| `PROD_FIREBASE_STORAGE_BUCKET` | Firebase Storage Bucket |
| `PROD_FIREBASE_MESSAGING_SENDER_ID` | Firebase Messaging Sender ID |
| `PROD_FIREBASE_APP_ID` | Firebase App ID |
| `PROD_FIREBASE_MEASUREMENT_ID` | Firebase Measurement ID |

---

## デプロイフロー（本番）

本番環境は **Blue-Greenデプロイ** で運用する。トラフィック切り替えを手動で行うことで、デプロイ後の動作確認を経てから本番反映できる。

リリースタグは `release/x.y.z` 形式。旧AWS時代の `release/0.0.0`〜`release/0.0.9`、GCP移管後の `gcp-release/0.0.x` が履歴として残っているため、バージョンは既存タグの続き（`gcp-release` の最新バージョンの次）から採番する。

```
1. タグ作成
   git tag release/x.y.z
   git push origin release/x.y.z
         │
         ▼
2. [自動] deploy-gcp-production.yml 実行
   - Dockerイメージをビルド
   - Artifact Registryにプッシュ
   - Cloud Run Jobイメージを更新
   - Cloud Runに新リビジョンをデプロイ（トラフィック0%）
   - latest タグを最新のreadyリビジョンに付与
         │
         ▼
3. [手動] run-migration.yml 実行
   - Cloud Run JobsでPrismaマイグレーション実行
         │
         ▼
4. [手動] latest タグのURLで動作確認
   - Googleログインを含めて新リビジョンを確認
         │
         ▼
5. [手動] switch-traffic.yml 実行
   - リビジョン名を指定してトラフィック100%切り替え
   - CONFIRM確認あり（誤操作防止）
```

### タグ付きURL

新リビジョンにはトラフィック0%のまま2つのタグが付き、タグごとのURLで直接アクセスできる。

| タグ | URL | 指す先 |
|------|-----|--------|
| `v{バージョン}`（例: `v0-1-5`） | `https://v0-1-5---${SERVICE_HOST}` | そのバージョンのリビジョン（リリースごとに増える） |
| `latest` | `https://latest---${SERVICE_HOST}` | 最新のreadyリビジョン（デプロイのたびに自動で移る） |

`${SERVICE_HOST}` は `gcloud run services describe motoreco-web --region=asia-northeast1 --format='value(status.url)'` のホスト部分（`motoreco-web-xxxxxxxxxx-an.a.run.app`）。`latest` タグのURLは deploy-gcp-production.yml の「Display next steps」にも表示される。

- Googleログイン（`signInWithPopup`）は Firebase Authentication の承認済みドメインにあるホストでしか動かない。承認済みドメインには `latest` タグのURLだけを登録しているため、デプロイ後の動作確認は `latest` タグのURLで行う。
- 承認済みドメイン `X` は `X` と `*.X` に一致する。タグ付きURLは `{タグ}---{サービスURL}` 形式で、サービスURLのサブドメインではないため、タグごとの登録が必要になる。`a.run.app` などを登録すると他者のCloud Runも許可してしまうため登録しない。
- タグ付きURLの接続先は本番のCloud SQLと本番のFirebaseである。動作確認で作ったデータは本番データとして残る。
- `--set-tags` や `--clear-tags` でタグを整理すると `latest` タグも消える。次のデプロイで付け直される。

---

## GitHub Actionsワークフロー

| ファイル | トリガー | 内容 |
|---------|---------|------|
| `deploy-gcp-production.yml` | `release/*` タグ作成 | イメージビルド＆新リビジョンデプロイ（no-traffic）＆ `latest` タグ付与 |
| `run-migration.yml` | 手動（workflow_dispatch） | Cloud Run JobsでPrismaマイグレーション実行 |
| `switch-traffic.yml` | 手動（workflow_dispatch） | 指定リビジョンへトラフィック100%切り替え |
| `every-pr-check.yml` | PRオープン/更新 | lint・build・test（PostgreSQL / Firebase Emulator使用） |
| `purge-quit-users.yml` | 週次cron（毎週月曜04:00 JST）＋手動（workflow_dispatch） | 猶予期間(30日)を超過した退会ユーザーの完全削除バッチAPI（`POST /api/internal/purge-quit-users`）をHTTPで呼び出す |
| `maintenance-reminders.yml` | 日次cron（毎日08:00 JST）＋手動（workflow_dispatch。`mode`を選べる） | メンテナンス通知バッチAPI（`POST /api/internal/maintenance-reminders`）と保険の満了通知バッチAPI（`POST /api/internal/insurance-reminders`）を続けてHTTPで呼び出す。Secrets未登録なら何もせず終わる |

### 完全削除バッチ（purge-quit-users.yml）

退会ユーザーの完全物理削除（Firebase Authアカウント・DB関連データ・Storage実ファイル）は、GCPのCloud Schedulerではなく **GitHub Actionsのschedule** から実行する（GCPの新規課金リソースを増やさないための方針）。

内部バッチAPI・システムAPIキー管理は、一般ユーザー向けAPIを持つ`motoreco-web`ではなく、管理者専用の`motoreco-admin`（Next.js Route Handler）に実装する。呼び出し先URLはGitHubリポジトリ（またはproduction environment）のVariables `ADMIN_API_BASE_URL` で管理する。

```
GitHub Actions (schedule: cron)
  │ HTTP POST (Proxy-Authorization: Bearer <IAP用アクセストークン>
  │            Authorization: Bearer <システムAPIキー>)
  ▼
Cloud Run (motoreco-admin)
  POST /api/internal/purge-quit-users
  │ MSystemApiKeyのハッシュ照合で認証（IP制限ミドルウェアの対象外）
  ▼
PurgeUserService
  1. Firebase Authアカウント削除（失敗時はDB削除に進まず、次回バッチで再試行できるようにする）
  2. Storage実ファイル削除
  3. TUserPlanHistory（changedBy）の明示削除（Restrict FK対応）
  4. MUser削除（Cascadeで関連データ削除）
```

- 認証はDB管理の`MSystemApiKey`テーブルによるハッシュ照合（環境変数ではない）。発行・失効は管理者専用API/UI（`motoreco-admin`の`/system-api-keys`）で行う。
- ワークフロー内で参照する平文キーはGitHub Secretsの`INTERNAL_PURGE_SECRET`に登録する（登録作業はリポジトリ管理者が別途実施する）。
- 対象ユーザーが1件失敗してもバッチ全体は継続する（ユーザー単位でtry/catch）。

### メンテナンス通知バッチ（maintenance-reminders.yml）

点検時期が近い項目と過ぎた項目を、毎日1回まとめてアプリ内通知とメールで知らせる。完全削除バッチと同じく、GitHub Actionsのscheduleから`motoreco-admin`の内部バッチAPIを呼ぶ。呼び出し先URLも同じVariables `ADMIN_API_BASE_URL`を使う。

判定のルールは`01_domain/bike_maintenance.md`の「メンテナンスの通知」、テーブルは`02_design/db_schema.md`の「メンテナンスの通知」を参照。

```
GitHub Actions (schedule: 毎日08:00 JST / workflow_dispatch)
  │ HTTP POST ?mode=notify|baseline|dryRun
  │           (Proxy-Authorization: Bearer <IAP用アクセストークン>
  │            Authorization: Bearer <システムAPIキー>)
  ▼
Cloud Run (motoreco-admin)
  POST /api/internal/maintenance-reminders
  │ MSystemApiKeyのハッシュ照合で認証（IP制限ミドルウェアの対象外）
  ▼
MaintenanceReminderBatchService
  1. 対象ユーザーを取り出す（ACTIVE・ゲスト以外・アプリ内かメールがオン・OWNのバイクあり）
  2. バイクごとにMaintenanceReminderEvaluationService（@repo/shared-domain）で判定
  3. トランザクション内でTUserMyBikeMaintenanceReminderを入れ、
     実際に入った分だけTNotificationをバイク1台につき1件作る
  4. コミット後、メールをユーザー1人につき1通にまとめて送り（@repo/email / Resend）、emailSentAtを入れる
  5. 件数（対象のバイク数・作った通知の数・送ったメールの数・失敗したユーザーID）を返す
```

- 認証は完全削除バッチと同じく`MSystemApiKey`のハッシュ照合。このバッチ用のキーを別に発行し、平文キーをGitHub Secretsの`INTERNAL_MAINTENANCE_REMINDER_SECRET`に登録する。
- `INTERNAL_MAINTENANCE_REMINDER_SECRET`が未登録なら、ワークフローはAPIを呼ばずに正常終了する。リリースの手順が終わるまで、毎日の実行を止めておくため。
- 二重に呼ばれても、送った記録のユニーク制約で同じ通知は作らない。
- 対象ユーザーが1人失敗してもバッチ全体は継続する（ユーザー単位でtry/catch）。
- admin は判定に`@repo/shared-domain`、メールの送信に`@repo/email`を使う。admin のCloud Runには`RESEND_API_KEY` / `RESEND_FROM_EMAIL`を渡す（Secret Managerの`resend-api-key` / `resend-from-email`。`motoreco-web`と同じシークレット）。
- 通知メールには、ログインせずに止めるためのトークンを載せる。署名のシークレット`EMAIL_UNSUBSCRIBE_SECRET`（Secret Managerの`email-unsubscribe-secret`、32文字以上）は、発行するadminと検証するwebで同じ値を使う。値を変えると、送信済みのメールの停止リンクがすべて無効になる。
- adminに`EMAIL_UNSUBSCRIBE_SECRET`がなければ、どの`mode`でも何も書き込まずに500を返す。

**mode（クエリ）**

| `mode` | 送った記録 | アプリ内通知 | メール | 使う場面 |
|--------|----------|------------|-------|---------|
| `notify`（既定） | 入れる | 作る | 送る | 毎日の実行 |
| `baseline` | 入れる | 作らない | 送らない | リリース後の最初の1回 |
| `dryRun` | 入れない | 作らない | 送らない | 件数と内容の確認。送るはずの内容を返す |

`baseline`は、リリースの時点ですでに当てはまる項目を「送った」扱いにする。過去に点検時期を過ぎた項目の通知が、リリース直後にまとめて届くのを避けるため。

**リリース時の手順**（リポジトリ管理者がこの順に行う）

1. Secret Managerに`email-unsubscribe-secret`を登録し、webとadminのCloud Runが使うサービスアカウントに読み取り権限を付ける。デプロイのワークフローが参照するため、登録する前にデプロイすると失敗する。

   ```bash
   openssl rand -base64 48 | tr -d '\n' | gcloud secrets create email-unsubscribe-secret --data-file=-
   gcloud secrets add-iam-policy-binding email-unsubscribe-secret \
     --member="serviceAccount:<Cloud Runのサービスアカウント>" \
     --role="roles/secretmanager.secretAccessor"
   ```

2. 通常のデプロイフローでweb・adminをデプロイし、`run-migration.yml`でマイグレーション（`20261213094521_add_maintenance_reminder`）を流す。adminはタグのデプロイ時点で新しいリビジョンに切り替わる。
3. webの動作を確かめ、`switch-traffic.yml`でトラフィックを切り替える。
4. adminの管理画面（`/system-api-keys`）でこのバッチ用のシステムAPIキーを発行し、GitHub Secretsの`INTERNAL_MAINTENANCE_REMINDER_SECRET`に登録する。
5. `maintenance-reminders.yml`を手動実行し、`mode=dryRun`で対象の件数を確かめる。
6. 手動実行で`mode=baseline`を流す。
7. 翌日から毎日の実行（`mode=notify`）に任せる。

手順4で登録した時点から毎日の実行が動く。4〜6は、08:00 JSTの実行をまたがないように続けて行う。`baseline`より先に毎日の実行が走ると、当てはまる項目の通知がまとめて届く。

### 保険の満了通知バッチ（maintenance-reminders.yml の2つ目の手順）

満了日が近い保険と過ぎた保険を、毎日1回まとめてアプリ内通知とメールで知らせる。メンテナンス通知バッチと同じワークフローの2つ目の手順で呼ぶ。1つ目の手順が失敗しても、2つ目は実行する（`if: ${{ !cancelled() }}`）。

判定のルールは`01_domain/insurance.md`の「保険の満了通知」、テーブルは`02_design/db_schema.md`の「保険」を参照。

```
GitHub Actions (schedule: 毎日08:00 JST / workflow_dispatch)
  │ HTTP POST ?mode=notify|baseline|dryRun
  │           (Proxy-Authorization: Bearer <IAP用アクセストークン>
  │            Authorization: Bearer <システムAPIキー>)
  ▼
Cloud Run (motoreco-admin)
  POST /api/internal/insurance-reminders
  │ MSystemApiKeyのハッシュ照合で認証（IP制限ミドルウェアの対象外）
  ▼
InsuranceReminderBatchService
  1. 対象ユーザーを取り出す（ACTIVE・ゲスト以外・アプリ内かメールがオン・保険を登録したOWNのバイクあり）
  2. バイクごとにInsuranceReminderEvaluationService（@repo/shared-domain）で判定
  3. トランザクション内でTUserMyBikeInsuranceReminderを入れ、
     実際に入った分だけTNotification（BIKE_INSURANCE_REMINDER）をバイク1台につき1件作る
  4. コミット後、メールをユーザー1人につき1通にまとめて送り、emailSentAtを入れる
  5. メンテナンス通知バッチと同じ形の件数を返す
```

- 認証・`mode`・シークレット（`INTERNAL_MAINTENANCE_REMINDER_SECRET`、`EMAIL_UNSUBSCRIBE_SECRET`、`RESEND_*`）はメンテナンス通知バッチと同じものを使う。新しく登録するものはない。
- メールの停止リンクには`kind=insurance`を付け、保険の満了通知の用途で署名したトークンを載せる。
- 保険は新しく登録するデータのため、リリース時に`baseline`を流す必要はない（満了から31日以上たった契約は知らせない）。リリース後、マイグレーション（`20261220135425_add_insurance_and_periodic_inspection`）を流してから`mode=dryRun`で件数を確かめる。

---

## ローカル開発環境との対応

| 本番（GCP） | ローカル開発 |
|------------|------------|
| Cloud SQL（PostgreSQL 17） | Docker Compose で起動するPostgreSQL 17 |
| Secret Manager | `.env.local` に直接記載 |
| Firebase Authentication | Firebase Emulator |
| Firebase Storage | Firebase Emulator |

---

## 運用コマンド集

### ログ確認

```bash
# Cloud Runログ（直近）
gcloud logging read \
  "resource.type=cloud_run_revision AND resource.labels.service_name=motoreco-web" \
  --limit=50 \
  --project=${GCP_PROJECT_ID}

# エラーのみ
gcloud logging read \
  "resource.type=cloud_run_revision AND severity>=ERROR" \
  --limit=20 \
  --project=${GCP_PROJECT_ID}

# マイグレーションジョブのログ
gcloud logging read \
  "resource.type=cloud_run_job AND resource.labels.job_name=motoreco-migration" \
  --limit=20 \
  --project=${GCP_PROJECT_ID}
```

### マイグレーション手動実行

```bash
gcloud run jobs execute motoreco-migration \
  --region=asia-northeast1 \
  --wait
```

### リビジョン・トラフィック確認

```bash
# 現在のリビジョン一覧
gcloud run revisions list \
  --service=motoreco-web \
  --region=asia-northeast1

# トラフィック状況確認
gcloud run services describe motoreco-web \
  --region=asia-northeast1 \
  --format='value(status.traffic)'

# 手動でトラフィック切り替え（switch-traffic.ymlが使えない場合）
gcloud run services update-traffic motoreco-web \
  --to-revisions=<REVISION_NAME>=100 \
  --region=asia-northeast1
```

### Cloud SQL接続（メンテナンス時）

```bash
gcloud sql connect motoreco-db \
  --user=motoreco_admin \
  --project=${GCP_PROJECT_ID}
```

---

## トラブルシューティング

### Workload Identity Federation認証エラー（GitHub Actions）

```bash
# Service Accountのバインディング確認
gcloud iam service-accounts get-iam-policy \
  github-actions@${GCP_PROJECT_ID}.iam.gserviceaccount.com

# Workload Identity Pool確認
gcloud iam workload-identity-pools describe "github" \
  --location="global" \
  --project=${GCP_PROJECT_ID}
```

### Cloud Runデプロイエラー

```bash
# サービスログ確認
gcloud run services logs read motoreco-web \
  --region=asia-northeast1 \
  --limit=50

# サービス詳細（ステータス・環境変数確認）
gcloud run services describe motoreco-web \
  --region=asia-northeast1
```

### Cloud SQL接続エラー

```bash
# インスタンス状態確認
gcloud sql instances describe motoreco-db \
  --project=${GCP_PROJECT_ID}

# Authorized Networks確認
gcloud sql instances describe motoreco-db \
  --format='value(settings.ipConfiguration.authorizedNetworks)'
```
