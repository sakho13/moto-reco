import type {
  EmailMessage,
  MaintenanceReminderEmailBike,
  MaintenanceReminderEmailItem,
  MaintenanceReminderEmailPayload,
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
  MaintenanceReminderEmailItem['stage'],
  { label: string; tone: EmailBadgeTone }
> = {
  OVERDUE: { label: '過ぎています', tone: 'alert' },
  UPCOMING: { label: '近づいています', tone: 'notice' },
}

/** 通知設定の画面（お知らせのオン・オフと、知らせるタイミング） */
const NOTIFICATION_SETTINGS_URL = `${APP_BASE_URL}/app/profile/notifications`

/** 退会の手続きをする画面 */
const ACCOUNT_URL = `${APP_BASE_URL}/app/profile/account`

/**
 * 点検時期が近い・過ぎたメンテナンス項目を知らせるメール（ユーザー1人につき1通）
 *
 * @remarks
 * 項目は時期を過ぎたものを先に並べる。
 * メールソフトの登録解除ボタン（RFC 8058 のワンクリック解除）に対応するヘッダーを付ける。
 */
export class MaintenanceReminderEmail {
  constructor(private readonly _payload: MaintenanceReminderEmailPayload) {}

  build(): EmailMessage {
    const items = this._payload.bikes.flatMap((bike) => bike.items)
    const overdueCount = items.filter((item) => item.stage === 'OVERDUE').length
    const upcomingCount = items.length - overdueCount
    const heading =
      overdueCount > 0
        ? '点検時期を過ぎた項目があります'
        : '点検時期が近づいています'

    return {
      to: this._payload.to,
      subject: `MotoReco ${heading}`,
      html: renderEmailLayout({
        preheader: this._preheader(overdueCount, upcomingCount),
        heading,
        bodyHtml: [
          emailParagraph(
            `${escapeHtml(this._payload.userName)} さん、いつもMotoRecoをご利用いただきありがとうございます。`
          ),
          emailParagraph(
            '設定している点検間隔をもとに、点検時期が近づいている項目と過ぎている項目をお知らせします。'
          ),
          ...this._payload.bikes.map((bike) => this._bikeSection(bike)),
          emailParagraph(
            '点検や交換を済ませたら、メンテナンスを記録してください。次の点検時期は、記録した日と走行距離をもとに計算し直されます。'
          ),
        ].join(''),
        action: { label: '点検予定を見る', url: this._actionUrl() },
        footnoteHtml: [
          `メールでのお知らせは、${emailLink('こちら', this._unsubscribePageUrl())}からログインせずに止められます。`,
          `お知らせするタイミングは${emailLink('通知設定', NOTIFICATION_SETTINGS_URL)}から、項目ごとのお知らせは愛車の画面の「点検間隔の設定」から変えられます。`,
          `MotoRecoの利用をやめるときは、${emailLink('認証情報・退会', ACCOUNT_URL)}から退会できます。`,
        ].join('<br>'),
      }),
      headers: {
        'List-Unsubscribe': `<${this._unsubscribeApiUrl()}>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
      },
    }
  }

  private _preheader(overdueCount: number, upcomingCount: number): string {
    if (overdueCount > 0 && upcomingCount > 0) {
      return `点検時期を過ぎた項目が${overdueCount}件、近づいている項目が${upcomingCount}件あります。`
    }
    if (overdueCount > 0) {
      return `点検時期を過ぎた項目が${overdueCount}件あります。`
    }
    return `点検時期が近づいている項目が${upcomingCount}件あります。`
  }

  private _bikeSection(bike: MaintenanceReminderEmailBike): string {
    const items = [
      ...bike.items.filter((item) => item.stage === 'OVERDUE'),
      ...bike.items.filter((item) => item.stage !== 'OVERDUE'),
    ]

    return emailSectionList({
      heading: bike.bikeName,
      items: items.map((item) => ({
        title: item.typeName,
        description: item.detail,
        badge: STAGE_BADGE[item.stage],
      })),
      note:
        bike.currentMileage === null
          ? undefined
          : `走行距離は最後に記録した ${bike.currentMileage.toLocaleString('ja-JP')}km をもとにしています。`,
    })
  }

  /** メールを止める画面 */
  private _unsubscribePageUrl(): string {
    return `${APP_BASE_URL}/app/unsubscribe?token=${encodeURIComponent(this._payload.unsubscribeToken)}`
  }

  /** メールを止める API */
  private _unsubscribeApiUrl(): string {
    return `${APP_BASE_URL}/api/v1/user/notification-settings/unsubscribe?token=${encodeURIComponent(this._payload.unsubscribeToken)}`
  }

  private _actionUrl(): string {
    const [onlyBike] = this._payload.bikes
    if (this._payload.bikes.length === 1 && onlyBike) {
      return `${APP_BASE_URL}/app/my-bike/${encodeURIComponent(onlyBike.myUserBikeId)}`
    }
    return `${APP_BASE_URL}/app/home`
  }
}
