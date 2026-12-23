'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { stripMarkdownToText } from '@repo/markdown'
import type {
  ApiResponseAnnouncementList,
  ApiResponseNotificationList,
  SuccessResponse,
} from '@repo/shared-types'
import { formatDateTime } from '@repo/shared-utils'
import { BaseCard } from '@repo/ui/baseCard'
import { Button } from '@repo/ui/button'
import {
  getReminderLink,
  type ReminderLink,
} from '@/components/notification/reminderLink'
import { authenticatedFetch } from '@/lib/api/client'
import { withAuth } from '@/lib/hoc/withAuth'
import { useNotificationUnreadCount } from '@/lib/hooks/useNotifications'
import styles from './page.module.css'

type UnifiedItem = {
  id: string
  kind: 'notification' | 'announcement'
  title: string
  body: string
  isRead: boolean
  createdAt: string
  /** メンテナンス通知・保険の満了通知から開く画面へのリンク。それ以外は null（本文は1項目1行の複数行） */
  reminderLink: ReminderLink | null
}

function NotificationsPage() {
  const [items, setItems] = useState<UnifiedItem[]>([])
  const [loading, setLoading] = useState(true)
  const { mutate } = useNotificationUnreadCount()

  useEffect(() => {
    async function load() {
      try {
        const [notifRes, announceRes] = await Promise.all([
          authenticatedFetch('/api/v1/notifications?page=1'),
          authenticatedFetch('/api/v1/announcements'),
        ])
        if (!notifRes.ok || !announceRes.ok) return

        const notifJson =
          (await notifRes.json()) as SuccessResponse<ApiResponseNotificationList>
        const announceJson =
          (await announceRes.json()) as SuccessResponse<ApiResponseAnnouncementList>

        const merged: UnifiedItem[] = [
          ...notifJson.data.notifications.map((n) => ({
            id: n.notificationId,
            kind: 'notification' as const,
            title: n.title,
            body: n.body,
            isRead: n.isRead,
            createdAt: n.createdAt,
            reminderLink: getReminderLink(n),
          })),
          ...announceJson.data.announcements.map((a) => ({
            id: a.announcementId,
            kind: 'announcement' as const,
            title: a.title,
            body: stripMarkdownToText(a.body),
            isRead: a.isRead,
            createdAt: a.publishedAt,
            reminderLink: null,
          })),
        ].sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        )

        setItems(merged)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  async function handleMarkAllRead() {
    const unreadAnnouncements = items.filter(
      (i) => i.kind === 'announcement' && !i.isRead
    )
    await Promise.all([
      authenticatedFetch('/api/v1/notifications/read-all', { method: 'PATCH' }),
      ...unreadAnnouncements.map((a) =>
        authenticatedFetch(`/api/v1/announcements/${a.id}/read`, {
          method: 'PATCH',
        })
      ),
    ])
    setItems((prev) => prev.map((i) => ({ ...i, isRead: true })))
    mutate()
  }

  async function handleMarkRead(item: UnifiedItem) {
    if (item.isRead) return
    if (item.kind === 'notification') {
      await authenticatedFetch(`/api/v1/notifications/${item.id}/read`, {
        method: 'PATCH',
      })
    } else {
      await authenticatedFetch(`/api/v1/announcements/${item.id}/read`, {
        method: 'PATCH',
      })
    }
    setItems((prev) =>
      prev.map((i) =>
        i.id === item.id && i.kind === item.kind ? { ...i, isRead: true } : i
      )
    )
    mutate()
  }

  const unreadCount = items.filter((i) => !i.isRead).length

  return (
    <div className="w-full max-w-lg flex flex-col gap-4">
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>通知</h1>
        {unreadCount > 0 && (
          <Button
            type="button"
            variant="quiet"
            size="sm"
            onClick={handleMarkAllRead}
          >
            全て既読にする
          </Button>
        )}
      </div>

      <BaseCard title="">
        {loading && <p className={styles.empty}>読み込み中...</p>}
        {!loading && items.length === 0 && (
          <p className={styles.empty}>通知はありません</p>
        )}
        {!loading &&
          items.map((item) => (
            <div
              key={`${item.kind}-${item.id}`}
              className={`${styles.item} ${item.isRead ? styles.read : styles.unread}`}
            >
              <button
                type="button"
                className={`${styles.itemButton} ${item.reminderLink ? styles.itemButtonWithLink : ''}`}
                onClick={() => handleMarkRead(item)}
              >
                <div className={styles.itemContent}>
                  <p className={styles.itemTitle}>{item.title}</p>
                  <p
                    className={`${styles.itemBody} ${item.reminderLink ? styles.itemBodyReminder : ''}`}
                  >
                    {item.body}
                  </p>
                  <p className={styles.itemTime}>
                    {formatDateTime(item.createdAt)}
                  </p>
                </div>
                {!item.isRead && (
                  <span className={styles.dot} aria-hidden="true" />
                )}
              </button>
              {item.reminderLink && (
                <Link
                  href={item.reminderLink.href}
                  className={styles.itemLink}
                  onClick={() => handleMarkRead(item)}
                >
                  {item.reminderLink.label}
                </Link>
              )}
            </div>
          ))}
      </BaseCard>
    </div>
  )
}

export default withAuth(NotificationsPage)
