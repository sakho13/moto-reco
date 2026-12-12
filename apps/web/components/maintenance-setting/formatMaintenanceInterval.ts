/**
 * 点検間隔を「3,000km / 6ヶ月」の形式で整形する
 *
 * @remarks
 * どちらも null（目安なし）のときは「—」を返す。
 */
export function formatMaintenanceInterval(
  mileageInterval: number | null,
  periodMonths: number | null
): string {
  const parts: string[] = []
  if (mileageInterval !== null)
    parts.push(`${mileageInterval.toLocaleString()}km`)
  if (periodMonths !== null) parts.push(`${periodMonths}ヶ月`)
  return parts.length > 0 ? parts.join(' / ') : '—'
}
