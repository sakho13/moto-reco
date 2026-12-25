'use client'

import { SearchOutlined, UploadOutlined } from '@ant-design/icons'
import {
  CreateButton,
  DateField,
  EditButton,
  List,
  ShowButton,
  useTable,
} from '@refinedev/antd'
import type { CrudFilters, HttpError } from '@refinedev/core'
import { Button, Checkbox, Form, Input, Select, Space, Table, Tag } from 'antd'
import Link from 'next/link'
import type { ParkingPlaceKind, ParkingReservation } from '@repo/shared-types'
import { UserLink } from '@/components/HistoryLinks'
import {
  PARKING_PLACE_KIND_LABELS,
  PARKING_PLACE_STATUS_LABELS,
  PARKING_PLACE_STATUSES,
  PARKING_RESERVATION_LABELS,
  type ParkingPlaceStatus,
  toOptions,
} from '@/lib/parkingPlace'
import { NOWRAP_CELL } from '@/lib/tableColumns'

type ParkingPlaceRow = {
  id: string
  kind: ParkingPlaceKind
  name: string
  address: string | null
  reservation: ParkingReservation | null
  status: ParkingPlaceStatus
  reportCount: number
  unresolvedFlagCount: number
  createdBy: { id: string; name: string } | null
  createdAt: string
}

type SearchForm = {
  q?: string
  kind?: ParkingPlaceKind
  status?: ParkingPlaceStatus
  flagged?: boolean
}

export default function ParkingPlaceListPage() {
  const { tableProps, searchFormProps } = useTable<
    ParkingPlaceRow,
    HttpError,
    SearchForm
  >({
    syncWithLocation: true,
    resource: 'parking-places',
    onSearch: ({ q, kind, status, flagged }) => {
      // 条件を外したときに前の条件が残らないよう、空の値も渡す
      const filters: CrudFilters = [
        { field: 'q', operator: 'eq', value: q || undefined },
        { field: 'kind', operator: 'eq', value: kind },
        { field: 'status', operator: 'eq', value: status },
        {
          field: 'flagged',
          operator: 'eq',
          value: flagged ? 'true' : undefined,
        },
      ]
      return filters
    },
  })

  return (
    <List
      headerButtons={
        <Space>
          <Link href="/parking-places/import">
            <Button icon={<UploadOutlined />}>CSV取り込み</Button>
          </Link>
          <CreateButton />
        </Space>
      }
    >
      <Form
        {...searchFormProps}
        layout="inline"
        style={{ marginBottom: 16, rowGap: 8 }}
      >
        <Form.Item name="kind">
          <Select
            options={toOptions(PARKING_PLACE_KIND_LABELS)}
            placeholder="種類"
            allowClear
            style={{ minWidth: 140 }}
          />
        </Form.Item>
        <Form.Item name="status">
          <Select
            options={PARKING_PLACE_STATUSES.map((value) => ({
              value,
              label: PARKING_PLACE_STATUS_LABELS[value].label,
            }))}
            placeholder="状態"
            allowClear
            style={{ minWidth: 140 }}
          />
        </Form.Item>
        <Form.Item name="q">
          <Input placeholder="名前・住所で検索" allowClear />
        </Form.Item>
        <Form.Item
          name="flagged"
          // URLから戻した値は文字列になる
          getValueProps={(value: unknown) => ({
            checked: value === true || value === 'true',
          })}
          getValueFromEvent={(e: { target: { checked: boolean } }) =>
            e.target.checked
          }
        >
          <Checkbox>未対応の通報あり</Checkbox>
        </Form.Item>
        <Form.Item>
          <Button htmlType="submit" icon={<SearchOutlined />}>
            検索
          </Button>
        </Form.Item>
      </Form>
      <Table<ParkingPlaceRow> {...tableProps} rowKey="id" scroll={{ x: true }}>
        <Table.Column<ParkingPlaceRow>
          dataIndex="name"
          title="名前"
          render={(v: string, record) => (
            <Link href={`/parking-places/${record.id}`}>{v}</Link>
          )}
        />
        <Table.Column<ParkingPlaceRow>
          dataIndex="kind"
          title="種類"
          onCell={NOWRAP_CELL}
          render={(v: ParkingPlaceKind) => PARKING_PLACE_KIND_LABELS[v]}
        />
        <Table.Column<ParkingPlaceRow>
          dataIndex="address"
          title="住所"
          render={(v: string | null) => v ?? '—'}
        />
        <Table.Column<ParkingPlaceRow>
          dataIndex="status"
          title="状態"
          render={(v: ParkingPlaceStatus) => (
            <Tag color={PARKING_PLACE_STATUS_LABELS[v].color}>
              {PARKING_PLACE_STATUS_LABELS[v].label}
            </Tag>
          )}
        />
        <Table.Column<ParkingPlaceRow>
          dataIndex="unresolvedFlagCount"
          title="未対応の通報"
          onCell={NOWRAP_CELL}
          render={(v: number) =>
            v > 0 ? <Tag color="red">{v}件</Tag> : 'なし'
          }
        />
        <Table.Column<ParkingPlaceRow>
          dataIndex="reservation"
          title="予約（登録時）"
          onCell={NOWRAP_CELL}
          render={(v: ParkingReservation | null) =>
            v ? PARKING_RESERVATION_LABELS[v] : '—'
          }
        />
        <Table.Column<ParkingPlaceRow>
          dataIndex="reportCount"
          title="報告"
          onCell={NOWRAP_CELL}
          render={(v: number) => `${v}件`}
        />
        <Table.Column<ParkingPlaceRow>
          dataIndex="createdBy"
          title="登録者"
          render={(v: ParkingPlaceRow['createdBy']) =>
            v ? <UserLink {...v} /> : '退会したユーザー'
          }
        />
        <Table.Column<ParkingPlaceRow>
          dataIndex="createdAt"
          title="登録日"
          onCell={NOWRAP_CELL}
          render={(v: string) => <DateField value={v} format="YYYY/MM/DD" />}
        />
        <Table.Column<ParkingPlaceRow>
          title="操作"
          render={(_, record) => (
            <Space>
              <ShowButton hideText size="middle" recordItemId={record.id} />
              {record.status !== 'DELETED' && (
                <EditButton hideText size="middle" recordItemId={record.id} />
              )}
            </Space>
          )}
        />
      </Table>
    </List>
  )
}
