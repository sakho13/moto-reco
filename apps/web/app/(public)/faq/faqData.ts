import {
  ACCOUNT_LIMITS,
  formatLimit,
  formatMcpAccess,
  GUEST_ACCOUNT_TTL_DAYS,
} from '../pricing/pricingData'

export interface FaqItem {
  id: string
  category: string
  question: string
  answer: string
}

export const FAQ_DATA: FaqItem[] = [
  // 基本機能カテゴリ
  {
    id: 'basic-1',
    category: '基本機能',
    question: 'moto-recoはどのような機能がありますか?',
    answer:
      'moto-recoは、バイクのメンテナンス履歴管理、給油記録、燃費計算、次回メンテナンスの通知など、バイクの維持管理に必要な機能を備えています。複数台のバイクを一元管理することも可能です。',
  },
  {
    id: 'basic-2',
    category: '基本機能',
    question: '何台までバイクを登録できますか?',
    answer: `バイクの登録は、無料プランでは${formatLimit(ACCOUNT_LIMITS.free.bike, '台まで')}です。現在準備中のプレミアムプランでは、${formatLimit(ACCOUNT_LIMITS.premium.bike, '台まで')}となる予定です。`,
  },
  {
    id: 'basic-3',
    category: '基本機能',
    question: 'オフラインでも使用できますか?',
    answer:
      'いいえ。moto-recoはクラウドベースのアプリケーションであり、インターネット接続が必要です。',
  },

  // 給油記録カテゴリ
  {
    id: 'fuel-1',
    category: '給油記録',
    question: '燃費はどのように計算されますか?',
    answer:
      '給油量と走行距離から自動的に燃費(km/L)を計算します。継続的に記録することで、燃費の推移をグラフで確認できます。',
  },
  {
    id: 'fuel-2',
    category: '給油記録',
    question: '過去の給油記録を編集できますか?',
    answer:
      'はい、過去の記録は編集・削除が可能です。入力ミスがあった場合でも、後から修正できます。',
  },

  // メンテナンス記録カテゴリ
  {
    id: 'maintenance-1',
    category: 'メンテナンス記録',
    question: 'メンテナンス履歴には何を記録できますか?',
    answer:
      '実施日、実施時の走行距離、整備した項目（エンジンオイル、ブレーキパッド、タイヤなど）、メモを記録できます。整備を記録すると、項目ごとの点検間隔（走行距離・期間）から次の点検時期を計算し、時期が近づいたときと過ぎたときに、アプリ内とメールでお知らせします。点検間隔は、愛車の画面の「点検間隔を設定」から項目ごとに変更できます。なお、ゲストの方は、お知らせの受け取りと点検間隔の変更をご利用いただけません。',
  },

  // アカウント・セキュリティカテゴリ
  {
    id: 'account-1',
    category: 'アカウント・セキュリティ',
    question: 'アカウントの作成は必要ですか?',
    answer: `アカウントを作成しなくても、ゲストとしてお試しいただけます。ゲストの利用期間は${GUEST_ACCOUNT_TTL_DAYS}日間で、登録できる件数にも上限があります。継続してご利用いただくには、アカウントの作成が必要です。無料で簡単に登録できます。`,
  },
  {
    id: 'account-2',
    category: 'アカウント・セキュリティ',
    question: 'データのバックアップは自動的に行われますか?',
    answer:
      'はい、ログインしている状態では、入力したデータは自動的にクラウドにバックアップされます。デバイスを変更しても、同じアカウントでログインすれば、データを引き継げます。',
  },
  {
    id: 'account-3',
    category: 'アカウント・セキュリティ',
    question: '対応しているログイン方法は何ですか?',
    answer:
      'メールアドレスとパスワードによるログインと、Googleアカウントによるログインに対応しています。Googleアカウントの場合は、ログイン画面の「Googleでログイン」または新規登録画面の「Googleで登録」から、そのまま新規登録できます。登録せずに試したい場合は、ゲストとしてもご利用いただけます。',
  },
  {
    id: 'account-4',
    category: 'アカウント・セキュリティ',
    question: 'データのプライバシーはどのように保護されていますか?',
    answer:
      '登録されたデータは暗号化され、安全に保管されています。また、第三者に無断で共有されることはありません。インフラにはGCP（Google Cloud Platform）を利用しています。',
  },
  {
    id: 'account-5',
    category: 'アカウント・セキュリティ',
    question: '認証にはどのような仕組みを使っていますか?',
    answer:
      '認証にはFirebase Authentication（Googleが提供するセキュアな認証基盤）を利用しています。パスワードは直接保存されず、業界標準のセキュリティプロトコルに基づいて管理されます。',
  },

  {
    id: 'account-6',
    category: 'アカウント・セキュリティ',
    question: 'ログイン方法をメール/パスワードとGoogleで切り替えられますか？',
    answer:
      'ログイン方法は1つのアカウントにつき1つで、プロフィールの「認証情報・退会」から切り替えられます。登録済みのメールアドレスと同じGoogleアカウントでログインした場合も、ログイン方法がGoogleに切り替わります。メール/パスワードに戻すには、「認証情報・退会」から切り替えるか、ログイン画面の「パスワードをお忘れですか？」からパスワード再設定を行ったうえでメールアドレスとパスワードでログインしてください。登録済みのデータはそのまま引き継がれます。',
  },
  {
    id: 'account-7',
    category: 'アカウント・セキュリティ',
    question: 'メンテナンスのお知らせメールを止めるにはどうすればよいですか?',
    answer:
      'お知らせメールの末尾にあるリンクから、ログインせずに止められます。プロフィールの「通知設定」で、メールでのお知らせをオフにすることもできます。退会は必要ありません。一部の項目だけ止めたい場合は、愛車の画面の「点検間隔の設定」から、項目ごとにオフにできます。',
  },
  {
    id: 'account-8',
    category: 'アカウント・セキュリティ',
    question: '退会するにはどうすればよいですか?',
    answer:
      'プロフィールの「認証情報・退会」にある「退会する」から手続きできます。退会日から30日間は、ご登録のメールアドレスに届く案内メールのリンクから復帰できます。30日を過ぎると、アカウントと記録は完全に削除されます。完全に削除されるまでは、同じメールアドレス・Googleアカウントで新しく登録することはできません。',
  },

  // 料金・プランカテゴリ
  {
    id: 'pricing-1',
    category: '料金・プラン',
    question: '無料で利用できますか?',
    answer:
      'はい、基本的な機能はすべて無料でご利用いただけます。現在、有料プランは準備中です。',
  },
  {
    id: 'pricing-2',
    category: '料金・プラン',
    question: '有料プランではどのような機能が追加されますか?',
    answer: `現在準備中のプレミアムプランでは、バイクの登録が${formatLimit(ACCOUNT_LIMITS.premium.bike, '台まで')}、ツーリングプランが${formatLimit(ACCOUNT_LIMITS.premium.touringPlan, '件まで / 台')}、MCP連携（AIアシスタント）が${formatMcpAccess(ACCOUNT_LIMITS.premium.allowedScopes)}となる予定です。料金とリリース時期は、決まり次第このページおよびアプリ内でお知らせします。`,
  },
]

export const FAQ_CATEGORIES = Array.from(
  new Set(FAQ_DATA.map((item) => item.category))
)
