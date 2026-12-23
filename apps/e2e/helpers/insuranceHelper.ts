import { BASE_URL } from './env'

const MS_PER_DAY = 24 * 60 * 60 * 1000
const JST_OFFSET_MS = 9 * 60 * 60 * 1000

/**
 * 今日（JST の暦日）から指定日数ずらした日付を `YYYY-MM-DD` で返す
 */
export function jstDateFromToday(days: number): string {
  return new Date(Date.now() + JST_OFFSET_MS + days * MS_PER_DAY)
    .toISOString()
    .slice(0, 10)
}

/**
 * `YYYY-MM-DD` を画面の表示（`YYYY/MM/DD`）に変える
 */
export function toDisplayDate(dateOnly: string): string {
  return dateOnly.replaceAll('-', '/')
}

/**
 * API経由で保険を登録し、insuranceId を返す
 */
export async function registerTestInsurance(
  token: string,
  myUserBikeId: string,
  insurance: {
    type: 'COMPULSORY' | 'VOLUNTARY'
    startDate: string
    endDate: string
    insurerName?: string
    policyNumber?: string
    premium?: number
    coverageNote?: string
  }
): Promise<string> {
  const res = await fetch(
    `${BASE_URL}/api/v1/user-bike/bike/${myUserBikeId}/insurances`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(insurance),
      signal: AbortSignal.timeout(30_000),
    }
  )
  if (!res.ok) {
    throw new Error(`保険登録失敗: ${res.status} ${await res.text()}`)
  }
  const json = (await res.json()) as {
    data: { insurance: { insuranceId: string } }
  }
  return json.data.insurance.insuranceId
}
