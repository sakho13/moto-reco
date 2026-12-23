'use client'

import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import type { ApiResponseMaintenanceScheduleItem } from '@repo/shared-types'
import { PeriodicInspectionKinds } from '@/components/maintenance-log/PeriodicInspectionKinds'
import { useCanEditMaintenanceSetting } from '@/lib/hooks/useCanEditMaintenanceSetting'
import { useMaintenanceSchedule } from '@/lib/hooks/useMaintenanceSchedule'
import styles from './MaintenanceScheduleSection.module.css'

const DISPLAY_COUNT = 3

/** 記録が無いときに、記録を促す行を出す項目 */
const PROMPT_WHEN_NO_RECORD = 'PERIODIC_INSPECTION'

type Props = {
  bikeId: string
}

/**
 * 点検予定の1行分の表記を組み立てる
 *
 * @remarks
 * `basis` が MILEAGE なら残り走行距離、PERIOD なら残り日数を主役にする。
 * 超過（OVERDUE）の場合は「あと」ではなく「◯超過」に言い換え、
 * マイナス表記に頼らず一目で分かるようにする。
 */
function formatRemaining(item: ApiResponseMaintenanceScheduleItem): string {
  if (item.basis === 'MILEAGE' && item.remainingMileage !== null) {
    const value = Math.abs(item.remainingMileage).toLocaleString()
    return item.status === 'OVERDUE' ? `${value}km 超過` : `あと ${value}km`
  }
  if (item.basis === 'PERIOD' && item.remainingDays !== null) {
    const value = Math.abs(item.remainingDays).toLocaleString()
    return item.status === 'OVERDUE' ? `${value}日 超過` : `あと ${value}日`
  }
  return '—'
}

/**
 * 点検の予定（Issue #575「04 画面案」c）
 *
 * @remarks
 * 既存の点検予定API（`GET /bike/{id}/maintenance-schedule`）を使い、
 * 残りが少ない順に2〜3件だけ表示する。整備記録が無い（NO_RECORD）・
 * マスタに推奨間隔が無い（NO_INTERVAL）項目は算出根拠が無く、
 * 推測で「あと◯km」を出すと誤解を招くためここには出さない
 * （全項目はメンテナンス履歴画面のリンクから確認できる）。
 * 点検間隔の設定画面へのリンクは、編集できるユーザーにだけ出す。
 *
 * ただし1年点検は、前回の記録が無いと点検予定にも通知にも出ないため、
 * 通知がオンで記録が無いときだけ「記録する」行を出して記録を促す。
 * 記録が無い項目も見分けるため、件数を絞らずに全項目を取得する。
 * 1年点検には車検の年の24か月点検も含むため、名前の下に点検の種類を並べて示す。
 *
 * データ取得中・取得エラー時はセクションごと出さない
 * （空カード・エラー表示・スケルトンは作らない）。
 */
export function MaintenanceScheduleSection({ bikeId }: Props) {
  const { data, error } = useMaintenanceSchedule(bikeId)
  const { canEdit } = useCanEditMaintenanceSetting()

  if (error || data === undefined) return null

  const items = data
    .filter(
      (item) => item.status !== 'NO_RECORD' && item.status !== 'NO_INTERVAL'
    )
    .slice(0, DISPLAY_COUNT)
  // 通知オフの項目は API が返さないため、見つかれば通知オンで記録が無い
  const promptItem = data.find(
    (item) => item.type === PROMPT_WHEN_NO_RECORD && item.status === 'NO_RECORD'
  )

  return (
    <section
      className={styles.section}
      data-testid="maintenance-schedule-section"
    >
      <h2 className={styles.title}>点検の予定</h2>

      {items.length === 0 ? (
        <p className={styles.empty}>
          点検記録がまだありません。整備を記録すると、次回の目安がここに表示されます。
        </p>
      ) : (
        <ul className={styles.list}>
          {items.map((item) => (
            <li key={item.type} className={styles.row}>
              <span className={styles.nameBlock}>
                <span className={styles.name}>{item.typeName}</span>
                {item.type === PROMPT_WHEN_NO_RECORD && (
                  <PeriodicInspectionKinds />
                )}
              </span>
              <span
                className={
                  item.status === 'OVERDUE'
                    ? styles.remainingOverdue
                    : item.status === 'UPCOMING'
                      ? styles.remainingUpcoming
                      : styles.remaining
                }
              >
                {formatRemaining(item)}
              </span>
            </li>
          ))}
        </ul>
      )}

      {promptItem && (
        <div className={styles.prompt} data-testid="periodic-inspection-prompt">
          <p className={styles.promptText}>
            {promptItem.typeName}
            の記録がありません。前回の点検を記録すると、次回の時期をお知らせします。
          </p>
          <PeriodicInspectionKinds className={styles.promptKinds} />
          <Link
            href={`/app/my-bike/${bikeId}/maintenance-logs?register=${promptItem.type}`}
            className={styles.footerLink}
          >
            {promptItem.typeName}を記録する
            <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
          </Link>
        </div>
      )}

      <div className={styles.footer}>
        <Link
          href={`/app/my-bike/${bikeId}/maintenance-logs`}
          className={styles.footerLink}
        >
          メンテナンス履歴を見る
          <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
        </Link>
        {canEdit && (
          <Link
            href={`/app/my-bike/${bikeId}/maintenance-settings`}
            className={styles.footerLink}
          >
            点検間隔を設定
            <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
          </Link>
        )}
      </div>
    </section>
  )
}
