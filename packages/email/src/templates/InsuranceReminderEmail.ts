import type {
  EmailMessage,
  InsuranceReminderEmailBike,
  InsuranceReminderEmailItem,
  InsuranceReminderEmailPayload,
} from '../domain/email'
import { escapeHtml } from '../utils/escapeHtml'
import {
  APP_BASE_URL,
  type EmailBadgeTone,
  emailLink,
  emailParagraph,
  emailSectionList,
  renderEmailLayout,
} from './layout/emailLayout'

const STAGE_BADGE: Record<
  InsuranceReminderEmailItem['stage'],
  { label: string; tone: EmailBadgeTone }
> = {
  EXPIRED: { label: '満了しています', tone: 'alert' },
  UPCOMING: { label: '満了が近づいています', tone: 'notice' },
}

/** 止めるメールの種類（配信停止のURLに付ける） */
const UNSUBSCRIBE_KIND = 'insurance'

/** 通知設定の画面（お知らせのオン・オフと、知らせるタイミング） */
const NOTIFICATION_SETTINGS_URL = `${APP_BASE_URL}/app/profile/notifications`

/** 退会の手続きをする画面 */
const ACCOUNT_URL = `${APP_BASE_URL}/app/profile/account`

/**
 * 満了日が近い・過ぎた保険を知らせるメール（ユーザー1人につき1通）
 *
 * @remarks
 * 保険は満了したものを先に並べる。
 * メールソフトの登録解除ボタン（RFC 8058 のワンクリック解除）に対応するヘッダーを付ける。
 * 配信停止のURLには種類（kind=insurance）を付け、メンテナンス通知のメールとは別に止められるようにする。
 */
export class InsuranceReminderEmail {
  constructor(private readonly _payload: InsuranceReminderEmailPayload) {}

  build(): EmailMessage {
    const items = this._payload.bikes.flatMap((bike) => bike.items)
    const expiredCount = items.filter((item) => item.stage === 'EXPIRED').length
    const upcomingCount = items.length - expiredCount
    const heading =
      expiredCount > 0
        ? '満了した保険があります'
        : '保険の満了日が近づいています'

    return {
      to: this._payload.to,
      subject: `MotoReco ${heading}`,
      html: renderEmailLayout({
        preheader: this._preheader(expiredCount, upcomingCount),
        heading,
        bodyHtml: [
          emailParagraph(
            `${escapeHtml(this._payload.userName)} さん、いつもMotoRecoをご利用いただきありがとうございます。`
          ),
          emailParagraph(
            '登録している保険のうち、満了日が近づいているものと過ぎているものをお知らせします。'
          ),
          ...this._payload.bikes.map((bike) => this._bikeSection(bike)),
          emailParagraph(
            '自賠責保険が切れたまま公道を走ることはできません。更新の手続きを済ませたら、新しい契約を登録してください。'
          ),
        ].join(''),
        action: { label: '保険を見る', url: this._actionUrl() },
        footnoteHtml: [
          `保険のお知らせメールは、${emailLink('こちら', this._unsubscribePageUrl())}からログインせずに止められます。`,
          `お知らせするタイミングは${emailLink('通知設定', NOTIFICATION_SETTINGS_URL)}から変えられます。`,
          `MotoRecoの利用をやめるときは、${emailLink('認証情報・退会', ACCOUNT_URL)}から退会できます。`,
        ].join('<br>'),
      }),
      headers: {
        'List-Unsubscribe': `<${this._unsubscribeApiUrl()}>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
      },
    }
  }

  private _preheader(expiredCount: number, upcomingCount: number): string {
    if (expiredCount > 0 && upcomingCount > 0) {
      return `満了した保険が${expiredCount}件、満了日が近づいている保険が${upcomingCount}件あります。`
    }
    if (expiredCount > 0) {
      return `満了した保険が${expiredCount}件あります。`
    }
    return `満了日が近づいている保険が${upcomingCount}件あります。`
  }

  private _bikeSection(bike: InsuranceReminderEmailBike): string {
    const items = [
      ...bike.items.filter((item) => item.stage === 'EXPIRED'),
      ...bike.items.filter((item) => item.stage !== 'EXPIRED'),
    ]

    return emailSectionList({
      heading: bike.bikeName,
      items: items.map((item) => ({
        title: item.typeName,
        description: item.detail,
        badge: STAGE_BADGE[item.stage],
      })),
    })
  }

  private _unsubscribeQuery(): string {
    return `token=${encodeURIComponent(this._payload.unsubscribeToken)}&kind=${UNSUBSCRIBE_KIND}`
  }

  /** メールを止める画面 */
  private _unsubscribePageUrl(): string {
    return `${APP_BASE_URL}/app/unsubscribe?${this._unsubscribeQuery()}`
  }

  /** メールを止める API */
  private _unsubscribeApiUrl(): string {
    return `${APP_BASE_URL}/api/v1/user/notification-settings/unsubscribe?${this._unsubscribeQuery()}`
  }

  private _actionUrl(): string {
    const [onlyBike] = this._payload.bikes
    if (this._payload.bikes.length === 1 && onlyBike) {
      return `${APP_BASE_URL}/app/my-bike/${encodeURIComponent(onlyBike.myUserBikeId)}/insurances`
    }
    return `${APP_BASE_URL}/app/home`
  }
}
