import type { Page } from '@playwright/test'
import { BASE_URL } from './env'

export type TestLocation = { latitude: number; longitude: number }

/** 1x1 の透明な PNG */
const BLANK_TILE = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64'
)

/**
 * テスト用の地点を返す
 *
 * @remarks
 * 駐車場は全ユーザーで共有するため、ほかのテストの検索に混ざらないよう、
 * テストごとに離れた海上の地点を使う。
 */
export function createIsolatedLocation(): TestLocation {
  return {
    latitude: Number((20 + Math.random() * 10).toFixed(4)),
    longitude: Number((150 + Math.random() * 20).toFixed(4)),
  }
}

/** 地点を北に `meters` ずらす */
export function moveNorth(
  location: TestLocation,
  meters: number
): TestLocation {
  return { ...location, latitude: location.latitude + meters / 111_195 }
}

/** 端末の現在地を固定し、地図タイルは外部に取りに行かず空の画像を返す */
export async function prepareParkingMap(
  page: Page,
  location: TestLocation | null
): Promise<void> {
  await page.route('https://*.tile.openstreetmap.org/**', (route) =>
    route.fulfill({ contentType: 'image/png', body: BLANK_TILE })
  )
  if (location) {
    await page.context().grantPermissions(['geolocation'])
    await page.context().setGeolocation(location)
  }
}

async function post(
  token: string,
  path: string,
  body: Record<string, unknown>
): Promise<{ data: Record<string, string> }> {
  const res = await fetch(`${BASE_URL}/api/v1/parking-places${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  })
  if (!res.ok) {
    throw new Error(`駐車場APIの失敗: ${res.status} ${await res.text()}`)
  }
  return (await res.json()) as { data: Record<string, string> }
}

/** API 経由で駐車場・宿泊施設を登録し、placeId を返す */
export async function registerTestParkingPlace(
  token: string,
  options: TestLocation & {
    name: string
    kind?: 'PARKING' | 'LODGING'
    [key: string]: unknown
  }
): Promise<string> {
  const json = await post(token, '', { kind: 'PARKING', ...options })
  return json.data['placeId']!
}

/** API 経由で「置けた / 置けなかった」を報告する（既定は今日置けた） */
export async function registerTestParkingReport(
  token: string,
  placeId: string,
  options: Record<string, unknown> = {}
): Promise<void> {
  await post(token, `/${placeId}/reports`, {
    couldPark: true,
    visitedOn: new Date(Date.now() + 9 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10),
    ...options,
  })
}
