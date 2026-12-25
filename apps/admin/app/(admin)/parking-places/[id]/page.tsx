'use client'

import { DateField, DeleteButton, EditButton, Show } from '@refinedev/antd'
import { useCustomMutation, useInvalidate, useShow } from '@refinedev/core'
import {
  Alert,
  Button,
  Descriptions,
  Popconfirm,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd'
import { useRouter } from 'next/navigation'
import type {
  ParkingFailReason,
  ParkingPlaceFields,
  ParkingPlaceFlagReason,
  ParkingReservation,
} from '@repo/shared-types'
import { UserLink } from '@/components/HistoryLinks'
import { getApiError } from '@/lib/apiError'
import {
  buildGoogleMapsUrl,
  LODGING_PARKING_LOCATION_LABELS,
  PARKING_FAIL_REASON_LABELS,
  PARKING_FLAG_REASON_LABELS,
  PARKING_PLACE_KIND_LABELS,
  PARKING_PLACE_STATUS_LABELS,
  PARKING_RESERVATION_LABELS,
  type ParkingPlaceModerationAction,
  type ParkingPlaceStatus,
} from '@/lib/parkingPlace'
import { NOWRAP_CELL } from '@/lib/tableColumns'

type User = { id: string; name: string }

type Flag = {
  id: string
  reason: ParkingPlaceFlagReason
  note: string | null
  resolvedAt: string | null
  createdAt: string
  user: User
}

type Report = {
  id: string
  couldPark: boolean
  failReasons: ParkingFailReason[]
  reservation: ParkingReservation | null
  displacement: number | null
  comment: string | null
  visitedAt: string
  user: User
}

type ParkingPlaceDetail = ParkingPlaceFields & {
  id: string
  status: ParkingPlaceStatus
  reportCount: number
  unresolvedFlagCount: number
  createdBy: User | null
  createdAt: string
  updatedAt: string
  flags: Flag[]
  reports: Report[]
}

type ModerationButton = {
  action: ParkingPlaceModerationAction
  label: string
  confirm: string
}

/** 状態に応じて、運営が選べる操作を返す */
const getModerationButtons = (
  place: ParkingPlaceDetail
): ModerationButton[] => {
  const hasFlags = place.unresolvedFlagCount > 0
  const buttons: (ModerationButton | false)[] =
    place.status === 'VISIBLE'
      ? [
          hasFlags && {
            action: 'PUBLISH',
            label: '公開のままにする',
            confirm: '通報を対応済みにして、公開を続けますか？',
          },
          {
            action: 'HIDE',
            label: '非表示にする',
            confirm: 'アプリに出なくなります。非表示にしますか？',
          },
        ]
      : [
          {
            action: 'PUBLISH',
            label: '公開に戻す',
            confirm: 'アプリに出るようになります。公開に戻しますか？',
          },
          hasFlags && {
            action: 'HIDE',
            label: '非表示のままにする',
            confirm: '通報を対応済みにして、非表示を続けますか？',
          },
        ]
  return buttons.filter((button) => button !== false)
}

export default function ParkingPlaceShowPage() {
  const { query } = useShow<ParkingPlaceDetail>({ resource: 'parking-places' })
  const place = query.data?.data
  const router = useRouter()
  const invalidate = useInvalidate()
  const { mutate, mutation } = useCustomMutation()

  const moderate = (action: ParkingPlaceModerationAction) => {
    if (!place) return
    mutate(
      {
        url: `/api/admin/parking-places/${place.id}/moderation`,
        method: 'post',
        values: { action },
        successNotification: { type: 'success', message: '状態を更新しました' },
        errorNotification: (error) => ({
          type: 'error',
          message: getApiError(error)?.message ?? '更新に失敗しました',
        }),
      },
      {
        onSuccess: () =>
          invalidate({
            resource: 'parking-places',
            id: place.id,
            invalidates: ['list', 'detail'],
          }),
      }
    )
  }

  return (
    <Show
      isLoading={query.isLoading}
      headerButtons={
        place && (
          <Space wrap>
            {getModerationButtons(place).map(({ action, label, confirm }) => (
              <Popconfirm
                key={action}
                title={confirm}
                okText={label}
                onConfirm={() => moderate(action)}
              >
                <Button loading={mutation.isPending}>{label}</Button>
              </Popconfirm>
            ))}
            {place.status !== 'DELETED' && (
              <>
                <EditButton recordItemId={place.id} />
                <DeleteButton
                  recordItemId={place.id}
                  confirmTitle="アプリに出なくなります。削除しますか？"
                  onSuccess={() => router.push('/parking-places')}
                />
              </>
            )}
          </Space>
        )
      }
    >
      {place && (
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          {place.unresolvedFlagCount > 0 && (
            <Alert
              type="warning"
              showIcon
              message={`未対応の通報が${place.unresolvedFlagCount}件あります。内容を確かめて、公開するか非表示にするかを選んでください。`}
            />
          )}
          <Descriptions bordered column={1}>
            <Descriptions.Item label="状態">
              <Tag color={PARKING_PLACE_STATUS_LABELS[place.status].color}>
                {PARKING_PLACE_STATUS_LABELS[place.status].label}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="種類">
              {PARKING_PLACE_KIND_LABELS[place.kind]}
            </Descriptions.Item>
            <Descriptions.Item label="名前">{place.name}</Descriptions.Item>
            <Descriptions.Item label="位置">
              {place.latitude}, {place.longitude}{' '}
              <a
                href={buildGoogleMapsUrl(place)}
                target="_blank"
                rel="noopener noreferrer"
              >
                Google マップで確認
              </a>
            </Descriptions.Item>
            <Descriptions.Item label="住所">
              {place.address ?? '—'}
            </Descriptions.Item>
            <Descriptions.Item label="24時間出し入れ">
              {place.isAllDay === null
                ? '—'
                : place.isAllDay
                  ? 'できる'
                  : 'できない'}
            </Descriptions.Item>
            <Descriptions.Item label="駐車の予約（登録時）">
              {place.reservation
                ? PARKING_RESERVATION_LABELS[place.reservation]
                : '—'}
            </Descriptions.Item>
            {place.kind === 'LODGING' && (
              <Descriptions.Item label="駐車場所">
                {place.lodgingParkingLocation
                  ? LODGING_PARKING_LOCATION_LABELS[
                      place.lodgingParkingLocation
                    ]
                  : '—'}
              </Descriptions.Item>
            )}
            <Descriptions.Item label="料金">
              {place.feeNote ?? '—'}
            </Descriptions.Item>
            <Descriptions.Item label="台数">
              {place.capacity === null ? '—' : `${place.capacity}台`}
            </Descriptions.Item>
            <Descriptions.Item label="登録者">
              {place.createdBy ? (
                <UserLink {...place.createdBy} />
              ) : (
                '退会したユーザー'
              )}
            </Descriptions.Item>
            <Descriptions.Item label="登録日時">
              <DateField value={place.createdAt} format="YYYY/MM/DD HH:mm" />
            </Descriptions.Item>
            <Descriptions.Item label="更新日時">
              <DateField value={place.updatedAt} format="YYYY/MM/DD HH:mm" />
            </Descriptions.Item>
          </Descriptions>

          <div>
            <Typography.Title level={5}>
              通報（{place.flags.length}件）
            </Typography.Title>
            <Table<Flag>
              dataSource={place.flags}
              rowKey="id"
              size="small"
              pagination={{ pageSize: 20, hideOnSinglePage: true }}
              scroll={{ x: true }}
            >
              <Table.Column<Flag>
                title="対応"
                dataIndex="resolvedAt"
                onCell={NOWRAP_CELL}
                render={(v: string | null) =>
                  v ? <Tag>対応済み</Tag> : <Tag color="red">未対応</Tag>
                }
              />
              <Table.Column<Flag>
                title="理由"
                dataIndex="reason"
                render={(v: ParkingPlaceFlagReason) =>
                  PARKING_FLAG_REASON_LABELS[v]
                }
              />
              <Table.Column<Flag>
                title="メモ"
                dataIndex="note"
                render={(v: string | null) => v ?? '—'}
              />
              <Table.Column<Flag>
                title="通報者"
                dataIndex="user"
                render={(v: User) => <UserLink {...v} />}
              />
              <Table.Column<Flag>
                title="通報日時"
                dataIndex="createdAt"
                onCell={NOWRAP_CELL}
                render={(v: string) => (
                  <DateField value={v} format="YYYY/MM/DD HH:mm" />
                )}
              />
            </Table>
          </div>

          <div>
            <Typography.Title level={5}>
              駐車の報告（{place.reportCount}件
              {place.reportCount > place.reports.length &&
                `のうち新しい${place.reports.length}件`}
              ）
            </Typography.Title>
            <Table<Report>
              dataSource={place.reports}
              rowKey="id"
              size="small"
              pagination={{ pageSize: 20, hideOnSinglePage: true }}
              scroll={{ x: true }}
            >
              <Table.Column<Report>
                title="結果"
                dataIndex="couldPark"
                onCell={NOWRAP_CELL}
                render={(v: boolean) => (
                  <Tag color={v ? 'green' : 'red'}>
                    {v ? '置けた' : '置けなかった'}
                  </Tag>
                )}
              />
              <Table.Column<Report>
                title="置けなかった理由"
                dataIndex="failReasons"
                render={(v: ParkingFailReason[]) =>
                  v.map((r) => PARKING_FAIL_REASON_LABELS[r]).join('、') || '—'
                }
              />
              <Table.Column<Report>
                title="駐車の予約"
                dataIndex="reservation"
                render={(v: ParkingReservation | null) =>
                  v ? PARKING_RESERVATION_LABELS[v] : '—'
                }
              />
              <Table.Column<Report>
                title="排気量"
                dataIndex="displacement"
                onCell={NOWRAP_CELL}
                render={(v: number | null) => (v === null ? '—' : `${v}cc`)}
              />
              <Table.Column<Report>
                title="コメント"
                dataIndex="comment"
                render={(v: string | null) => v ?? '—'}
              />
              <Table.Column<Report>
                title="報告者"
                dataIndex="user"
                render={(v: User) => <UserLink {...v} />}
              />
              <Table.Column<Report>
                title="訪問日"
                dataIndex="visitedAt"
                onCell={NOWRAP_CELL}
                // 日付だけの値なので、時差で前後の日にならないよう先頭の日付を使う
                render={(v: string) => v.slice(0, 10).replaceAll('-', '/')}
              />
            </Table>
          </div>
        </Space>
      )}
    </Show>
  )
}
