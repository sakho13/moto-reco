import { existsSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, test, vi } from 'vitest'
import {
  EmailService,
  EmailType,
  type InsuranceReminderEmailBike,
  type InsuranceReminderEmailPayload,
  type MaintenanceReminderEmailBike,
  type MaintenanceReminderEmailPayload,
} from '@repo/email'

const MALICIOUS_NAME = '<a href="https://evil.example">ログイン</a>&\'"'
const ESCAPED_NAME =
  '&lt;a href=&quot;https://evil.example&quot;&gt;ログイン&lt;/a&gt;&amp;&#39;&quot;'

const buildService = () => {
  const send = vi.fn().mockResolvedValue(undefined)
  return { service: new EmailService({ send }), send }
}

const sentHtml = (send: ReturnType<typeof vi.fn>): string =>
  (send.mock.calls[0]?.[0] as { html: string } | undefined)?.html ?? ''

const sentMessage = (
  send: ReturnType<typeof vi.fn>
): { to: string; subject: string; html: string } =>
  send.mock.calls[0]?.[0] as { to: string; subject: string; html: string }

const buildMaintenanceReminderBike = (
  overrides: Partial<MaintenanceReminderEmailBike> = {}
): MaintenanceReminderEmailBike => ({
  myUserBikeId: 'bike-1',
  bikeName: 'CB400SF',
  currentMileage: 12345,
  items: [
    {
      typeName: 'エンジンオイル交換',
      stage: 'UPCOMING',
      detail: 'あと 320km（12,665km）',
    },
  ],
  ...overrides,
})

const buildMaintenanceReminderPayload = (
  overrides: Partial<MaintenanceReminderEmailPayload> = {}
): MaintenanceReminderEmailPayload => ({
  to: 'rider@example.com',
  userName: 'テストライダー',
  bikes: [buildMaintenanceReminderBike()],
  unsubscribeToken: 'dXNlci0x.c2ln',
  ...overrides,
})

describe('メールテンプレートのHTMLエスケープ', () => {
  test('ウェルカムメールでユーザー名がエスケープされる', async () => {
    const { service, send } = buildService()

    await service.sendByType(EmailType.WELCOME, {
      to: 'user@example.com',
      userName: MALICIOUS_NAME,
    })

    const html = sentHtml(send)
    expect(html).toContain(ESCAPED_NAME)
    expect(html).not.toContain('<a href="https://evil.example">')
  })

  test('退会完了メールでユーザー名がエスケープされ、トークンはURLエンコードされる', async () => {
    const { service, send } = buildService()

    await service.sendByType(EmailType.USER_QUIT, {
      to: 'user@example.com',
      userName: MALICIOUS_NAME,
      recoveryToken: 'abc"><script>',
    })

    const html = sentHtml(send)
    expect(html).toContain(ESCAPED_NAME)
    expect(html).not.toContain('<script>')
    expect(html).toContain('token=abc%22%3E%3Cscript%3E')
  })

  test('通知メールアドレス確認メールは確認リンクのみを含み、トークンはURLエンコードされる', async () => {
    const { service, send } = buildService()

    await service.sendByType(EmailType.NOTIFICATION_EMAIL_VERIFICATION, {
      to: 'new@example.com',
      token: 'abc"><script>',
    })

    const html = sentHtml(send)
    expect(html).not.toContain('<script>')
    expect(html).toContain(
      'https://moto-reco.com/app/verify-notification-email?token=abc%22%3E%3Cscript%3E'
    )
  })

  test('全メールが共通レイアウト（プレヘッダー・送信専用の案内）で組み立てられる', async () => {
    const { service, send } = buildService()

    await service.sendByType(EmailType.WELCOME, {
      to: 'user@example.com',
      userName: 'テスト',
    })
    await service.sendByType(EmailType.NOTIFICATION_EMAIL_VERIFICATION, {
      to: 'user@example.com',
      token: 'token',
    })
    await service.sendByType(EmailType.USER_QUIT, {
      to: 'user@example.com',
      userName: 'テスト',
      recoveryToken: 'token',
    })
    await service.sendByType(
      EmailType.MAINTENANCE_REMINDER,
      buildMaintenanceReminderPayload()
    )

    expect(send).toHaveBeenCalledTimes(4)
    for (const [message] of send.mock.calls as [{ html: string }][]) {
      expect(message.html).toMatch(/^<!doctype html>/)
      expect(message.html).toContain(
        '<meta name="color-scheme" content="light only">'
      )
      expect(message.html).toContain(
        'このメールは送信専用アドレスからお送りしています'
      )
    }
  })

  test('ヘッダーのロゴ画像はWebアプリのpublic配下に実在するファイルを参照する', async () => {
    const { service, send } = buildService()

    await service.sendByType(EmailType.WELCOME, {
      to: 'user@example.com',
      userName: 'テスト',
    })

    const html = sentHtml(send)
    const src = html.match(/<img src="https:\/\/moto-reco\.com(\/[^"]+)"/)?.[1]
    expect(src).toBeDefined()
    // public/ 配下以外（app/ のアイコン等）は命名規約次第で配信されないため、実ファイルの存在で確認する
    expect(
      existsSync(path.resolve(__dirname, '../../../public', `.${src}`))
    ).toBe(true)
  })
})

describe('メンテナンス通知メール', () => {
  test('sendByType で MAINTENANCE_REMINDER を渡すと、宛先を指定してリポジトリの send が1回呼ばれる', async () => {
    const { service, send } = buildService()

    await service.sendByType(
      EmailType.MAINTENANCE_REMINDER,
      buildMaintenanceReminderPayload()
    )

    expect(send).toHaveBeenCalledTimes(1)
    expect(sentMessage(send).to).toBe('rider@example.com')
  })

  test('時期が近づいている項目だけなら、件名は「点検時期が近づいています」になる', async () => {
    const { service, send } = buildService()

    await service.sendByType(
      EmailType.MAINTENANCE_REMINDER,
      buildMaintenanceReminderPayload()
    )

    const { subject, html } = sentMessage(send)
    expect(subject).toBe('MotoReco 点検時期が近づいています')
    expect(html).toContain('点検時期が近づいている項目が1件あります。')
    expect(html).not.toMatch(/>過ぎています<\/span>/)
  })

  test('時期を過ぎた項目が1件でもあれば、件名は「点検時期を過ぎた項目があります」になる', async () => {
    const { service, send } = buildService()

    await service.sendByType(
      EmailType.MAINTENANCE_REMINDER,
      buildMaintenanceReminderPayload({
        bikes: [
          buildMaintenanceReminderBike(),
          buildMaintenanceReminderBike({
            myUserBikeId: 'bike-2',
            bikeName: 'セロー250',
            items: [
              {
                typeName: 'ブレーキフルード交換',
                stage: 'OVERDUE',
                detail: '2027年1月10日（12日超過）',
              },
            ],
          }),
        ],
      })
    )

    const { subject, html } = sentMessage(send)
    expect(subject).toBe('MotoReco 点検時期を過ぎた項目があります')
    expect(html).toContain(
      '点検時期を過ぎた項目が1件、近づいている項目が1件あります。'
    )
  })

  test('時期を過ぎた項目には「過ぎています」の目印が付き、そのバイクの中で先に並ぶ', async () => {
    const { service, send } = buildService()

    await service.sendByType(
      EmailType.MAINTENANCE_REMINDER,
      buildMaintenanceReminderPayload({
        bikes: [
          buildMaintenanceReminderBike({
            items: [
              {
                typeName: 'エンジンオイル交換',
                stage: 'UPCOMING',
                detail: 'あと 320km（12,665km）',
              },
              {
                typeName: 'チェーン清掃',
                stage: 'OVERDUE',
                detail: '180km 超過（12,165km）',
              },
            ],
          }),
        ],
      })
    )

    const html = sentHtml(send)
    expect(html).toMatch(/チェーン清掃<span [^>]*>過ぎています<\/span>/)
    expect(html).toMatch(/エンジンオイル交換<span [^>]*>近づいています<\/span>/)
    expect(html).toContain('180km 超過（12,165km）')
    expect(html.indexOf('チェーン清掃')).toBeLessThan(
      html.indexOf('エンジンオイル交換')
    )
  })

  test('バイクごとに見出しと、最後に記録した走行距離をもとにした旨が出る', async () => {
    const { service, send } = buildService()

    await service.sendByType(
      EmailType.MAINTENANCE_REMINDER,
      buildMaintenanceReminderPayload({
        bikes: [
          buildMaintenanceReminderBike(),
          buildMaintenanceReminderBike({
            myUserBikeId: 'bike-2',
            bikeName: 'セロー250',
            currentMileage: 1234567,
          }),
        ],
      })
    )

    const html = sentHtml(send)
    expect(html).toContain('CB400SF')
    expect(html).toContain('セロー250')
    expect(html).toContain(
      '走行距離は最後に記録した 12,345km をもとにしています。'
    )
    expect(html).toContain(
      '走行距離は最後に記録した 1,234,567km をもとにしています。'
    )
  })

  test('走行距離が null のバイクには、走行距離をもとにした旨を出さない', async () => {
    const { service, send } = buildService()

    await service.sendByType(
      EmailType.MAINTENANCE_REMINDER,
      buildMaintenanceReminderPayload({
        bikes: [buildMaintenanceReminderBike({ currentMileage: null })],
      })
    )

    const html = sentHtml(send)
    expect(html).toContain('CB400SF')
    expect(html).not.toContain('走行距離は最後に記録した')
  })

  test('バイクが1台なら、点検予定のボタンはその愛車の画面へ飛び、IDはURLエンコードされる', async () => {
    const { service, send } = buildService()

    await service.sendByType(
      EmailType.MAINTENANCE_REMINDER,
      buildMaintenanceReminderPayload({
        bikes: [buildMaintenanceReminderBike({ myUserBikeId: 'a/b"><c' })],
      })
    )

    const html = sentHtml(send)
    expect(html).toMatch(
      /<a href="https:\/\/moto-reco\.com\/app\/my-bike\/a%2Fb%22%3E%3Cc"[^>]*>点検予定を見る<\/a>/
    )
    expect(html).not.toContain('https://moto-reco.com/app/home"')
  })

  test('バイクが複数台なら、点検予定のボタンはホームへ飛ぶ', async () => {
    const { service, send } = buildService()

    await service.sendByType(
      EmailType.MAINTENANCE_REMINDER,
      buildMaintenanceReminderPayload({
        bikes: [
          buildMaintenanceReminderBike(),
          buildMaintenanceReminderBike({ myUserBikeId: 'bike-2' }),
        ],
      })
    )

    const html = sentHtml(send)
    expect(html).toMatch(
      /<a href="https:\/\/moto-reco\.com\/app\/home"[^>]*>点検予定を見る<\/a>/
    )
    expect(html).not.toContain('/app/my-bike/')
  })

  test('脚注に通知設定へのリンクと、項目ごとのお知らせは点検間隔の設定で変えられる旨が出る', async () => {
    const { service, send } = buildService()

    await service.sendByType(
      EmailType.MAINTENANCE_REMINDER,
      buildMaintenanceReminderPayload()
    )

    const html = sentHtml(send)
    expect(html).toMatch(
      /<a href="https:\/\/moto-reco\.com\/app\/profile\/notifications"[^>]*>通知設定<\/a>/
    )
    expect(html).toContain('「点検間隔の設定」')
  })

  test('脚注の最初に、ログインせずにメールを止める画面へのリンクが出る', async () => {
    const { service, send } = buildService()

    await service.sendByType(
      EmailType.MAINTENANCE_REMINDER,
      buildMaintenanceReminderPayload()
    )

    const html = sentHtml(send)
    expect(html).toMatch(
      /<a href="https:\/\/moto-reco\.com\/app\/unsubscribe\?token=dXNlci0x\.c2ln"[^>]*>こちら<\/a>/
    )
    expect(html.indexOf('/app/unsubscribe')).toBeLessThan(
      html.indexOf('/app/profile/notifications')
    )
  })

  test('メールソフトのワンクリック解除に使うヘッダーが付く', async () => {
    const { service, send } = buildService()

    await service.sendByType(
      EmailType.MAINTENANCE_REMINDER,
      buildMaintenanceReminderPayload({ unsubscribeToken: 'a>b&c' })
    )

    expect(send.mock.calls[0]?.[0].headers).toEqual({
      'List-Unsubscribe':
        '<https://moto-reco.com/api/v1/user/notification-settings/unsubscribe?token=a%3Eb%26c>',
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    })
  })

  test('手続きのためのメールには、ワンクリック解除のヘッダーを付けない', async () => {
    const { service, send } = buildService()

    await service.sendByType(EmailType.USER_QUIT, {
      to: 'rider@example.com',
      userName: 'テストライダー',
      recoveryToken: 'token',
    })

    expect(send.mock.calls[0]?.[0].headers).toBeUndefined()
  })

  test('脚注に、通知設定の後へ退会の手続きをする画面へのリンクが出る', async () => {
    const { service, send } = buildService()

    await service.sendByType(
      EmailType.MAINTENANCE_REMINDER,
      buildMaintenanceReminderPayload()
    )

    const html = sentHtml(send)
    expect(html).toMatch(
      /<a href="https:\/\/moto-reco\.com\/app\/profile\/account"[^>]*>認証情報・退会<\/a>/
    )
    expect(html.indexOf('/app/profile/account')).toBeGreaterThan(
      html.indexOf('/app/profile/notifications')
    )
  })

  test('ユーザー名・バイク名・項目名・残りの文がエスケープされる', async () => {
    const { service, send } = buildService()

    await service.sendByType(
      EmailType.MAINTENANCE_REMINDER,
      buildMaintenanceReminderPayload({
        userName: MALICIOUS_NAME,
        bikes: [
          buildMaintenanceReminderBike({
            bikeName: '<script>alert(1)</script>',
            items: [
              {
                typeName: '<img src=x onerror=alert(2)>',
                stage: 'OVERDUE',
                detail: '<b>"あと"</b> & 1km',
              },
            ],
          }),
        ],
      })
    )

    const html = sentHtml(send)
    expect(html).toContain(ESCAPED_NAME)
    expect(html).not.toContain('<a href="https://evil.example">')
    expect(html).not.toContain('<script>')
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
    expect(html).not.toContain('<img src=x')
    expect(html).toContain('&lt;img src=x onerror=alert(2)&gt;')
    expect(html).not.toContain('<b>')
    expect(html).toContain('&lt;b&gt;&quot;あと&quot;&lt;/b&gt; &amp; 1km')
  })
})

const buildInsuranceReminderBike = (
  overrides: Partial<InsuranceReminderEmailBike> = {}
): InsuranceReminderEmailBike => ({
  myUserBikeId: 'bike-1',
  bikeName: 'CB400SF',
  items: [
    {
      typeName: '自賠責保険',
      stage: 'UPCOMING',
      detail: '2027/01/15 満了（あと20日）',
    },
  ],
  ...overrides,
})

const buildInsuranceReminderPayload = (
  overrides: Partial<InsuranceReminderEmailPayload> = {}
): InsuranceReminderEmailPayload => ({
  to: 'rider@example.com',
  userName: 'テストライダー',
  bikes: [buildInsuranceReminderBike()],
  unsubscribeToken: 'dXNlci0x.c2ln',
  ...overrides,
})

const sentHeaders = (
  send: ReturnType<typeof vi.fn>
): Record<string, string> | undefined =>
  (send.mock.calls[0]?.[0] as { headers?: Record<string, string> } | undefined)
    ?.headers

describe('保険の満了通知メール', () => {
  test('満了日が近い保険だけなら、件名は「保険の満了日が近づいています」になる', async () => {
    const { service, send } = buildService()

    await service.sendByType(
      EmailType.INSURANCE_REMINDER,
      buildInsuranceReminderPayload()
    )

    expect(send).toHaveBeenCalledTimes(1)
    const { to, subject, html } = sentMessage(send)
    expect(to).toBe('rider@example.com')
    expect(subject).toBe('MotoReco 保険の満了日が近づいています')
    expect(html).toContain('満了日が近づいている保険が1件あります。')
    expect(html).toContain('2027/01/15 満了（あと20日）')
    expect(html).not.toMatch(/>満了しています<\/span>/)
  })

  test('満了した保険があれば件名はそれを優先し、満了したものを先に並べる', async () => {
    const { service, send } = buildService()

    await service.sendByType(
      EmailType.INSURANCE_REMINDER,
      buildInsuranceReminderPayload({
        bikes: [
          buildInsuranceReminderBike({
            items: [
              {
                typeName: '任意保険',
                stage: 'UPCOMING',
                detail: '2027/02/01 満了（あと30日）',
              },
              {
                typeName: '自賠責保険',
                stage: 'EXPIRED',
                detail: '2026/12/10 満了（10日経過）',
              },
            ],
          }),
        ],
      })
    )

    const { subject, html } = sentMessage(send)
    expect(subject).toBe('MotoReco 満了した保険があります')
    expect(html).toContain(
      '満了した保険が1件、満了日が近づいている保険が1件あります。'
    )
    expect(html.indexOf('2026/12/10 満了')).toBeLessThan(
      html.indexOf('2027/02/01 満了')
    )
  })

  test('配信停止のURLには種類 insurance を付け、ワンクリック解除のヘッダーを付ける', async () => {
    const { service, send } = buildService()

    await service.sendByType(
      EmailType.INSURANCE_REMINDER,
      buildInsuranceReminderPayload()
    )

    expect(sentHtml(send)).toContain(
      'https://moto-reco.com/app/unsubscribe?token=dXNlci0x.c2ln&amp;kind=insurance'
    )
    expect(sentHeaders(send)).toEqual({
      'List-Unsubscribe':
        '<https://moto-reco.com/api/v1/user/notification-settings/unsubscribe?token=dXNlci0x.c2ln&kind=insurance>',
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    })
  })

  test('バイクが1台なら保険の画面へ、複数台ならホームへ案内する', async () => {
    const single = buildService()
    await single.service.sendByType(
      EmailType.INSURANCE_REMINDER,
      buildInsuranceReminderPayload()
    )
    expect(sentHtml(single.send)).toContain(
      'https://moto-reco.com/app/my-bike/bike-1/insurances'
    )

    const multiple = buildService()
    await multiple.service.sendByType(
      EmailType.INSURANCE_REMINDER,
      buildInsuranceReminderPayload({
        bikes: [
          buildInsuranceReminderBike(),
          buildInsuranceReminderBike({ myUserBikeId: 'bike-2' }),
        ],
      })
    )
    const html = sentHtml(multiple.send)
    expect(html).toContain('href="https://moto-reco.com/app/home"')
    expect(html).not.toContain('/insurances')
  })

  test('ユーザー名とバイク名はエスケープする', async () => {
    const { service, send } = buildService()

    await service.sendByType(
      EmailType.INSURANCE_REMINDER,
      buildInsuranceReminderPayload({
        userName: MALICIOUS_NAME,
        bikes: [buildInsuranceReminderBike({ bikeName: MALICIOUS_NAME })],
      })
    )

    const html = sentHtml(send)
    expect(html).not.toContain(MALICIOUS_NAME)
    expect(html).toContain(ESCAPED_NAME)
  })
})
