'use client'

import { DateField } from '@refinedev/antd'
import {
  Button,
  Checkbox,
  Form,
  InputNumber,
  Modal,
  message,
  Popconfirm,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd'
import { useMemo, useState } from 'react'
import {
  MAINTENANCE_SETTING_RANGE,
  type MaintenanceType,
} from '@repo/shared-types'
import { buildAdminIdTokenHeader } from '@/lib/adminIdToken'
import { getFirebaseAuth } from '@/lib/firebase/config'
import {
  buildMaintenanceSettingRows,
  formatMaintenanceInterval,
  type MaintenanceSettingRecord,
  type MaintenanceSettingRow,
} from '@/lib/maintenanceSettingRows'

type Props = {
  myBikeId: string
  settings: MaintenanceSettingRecord[]
  /** 設定を変えたあとに呼ぶ */
  onChanged: () => void
}

type SettingForm = {
  recommendedMileageInterval: number | null
  recommendedPeriodMonths: number | null
  isEnabled: boolean
}

const { MILEAGE_MIN, MILEAGE_MAX, PERIOD_MIN, PERIOD_MAX } =
  MAINTENANCE_SETTING_RANGE

const createIntegerRule = (label: string) => ({
  validator: (_: unknown, value: number | null | undefined) =>
    value == null || Number.isInteger(value)
      ? Promise.resolve()
      : Promise.reject(new Error(`${label}は整数で入力してください`)),
})

const toFormValues = (row: MaintenanceSettingRow): SettingForm => ({
  recommendedMileageInterval: row.setting
    ? row.setting.recommendedMileageInterval
    : row.defaultMileageInterval,
  recommendedPeriodMonths: row.setting
    ? row.setting.recommendedPeriodMonths
    : row.defaultPeriodMonths,
  isEnabled: row.setting?.isEnabled ?? true,
})

/**
 * マイバイクのメンテナンス項目ごとの点検間隔と通知の設定を一覧し、編集する
 *
 * @remarks
 * 既定値とこのバイクの設定を並べて表示する。設定のない項目は既定の点検間隔・通知オンで扱われる。
 */
export function MaintenanceSettingTable({
  myBikeId,
  settings,
  onChanged,
}: Props) {
  const rows = useMemo(() => buildMaintenanceSettingRows(settings), [settings])
  const [editing, setEditing] = useState<MaintenanceSettingRow | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [form] = Form.useForm<SettingForm>()
  const [messageApi, contextHolder] = message.useMessage()

  const sendRequest = async (
    type: MaintenanceType,
    init: RequestInit
  ): Promise<boolean> => {
    const token = await getFirebaseAuth().currentUser?.getIdToken()
    if (!token) {
      void messageApi.error('認証情報を取得できませんでした')
      return false
    }
    const res = await fetch(
      `/api/admin/my-bikes/${myBikeId}/maintenance-settings/${type}`,
      {
        ...init,
        headers: {
          'Content-Type': 'application/json',
          ...buildAdminIdTokenHeader(token),
        },
      }
    )
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { message?: string }
      void messageApi.error(err.message ?? '点検間隔の設定に失敗しました')
      return false
    }
    return true
  }

  /**
   * 編集モーダルを開く
   *
   * @remarks
   * フォームのインスタンスはモーダルを閉じた後も値を保持するため、開くたびに対象項目の値を入れる。
   */
  const openEditor = (row: MaintenanceSettingRow) => {
    form.setFieldsValue(toFormValues(row))
    setEditing(row)
    setModalOpen(true)
  }

  const handleSave = async (values: SettingForm) => {
    if (!editing) return
    setSubmitting(true)
    try {
      const ok = await sendRequest(editing.type, {
        method: 'PUT',
        body: JSON.stringify({
          recommendedMileageInterval: values.recommendedMileageInterval ?? null,
          recommendedPeriodMonths: values.recommendedPeriodMonths ?? null,
          isEnabled: values.isEnabled,
        }),
      })
      if (!ok) return
      void messageApi.success(`${editing.typeName}の点検間隔を保存しました`)
      setModalOpen(false)
      onChanged()
    } finally {
      setSubmitting(false)
    }
  }

  const handleReset = async (row: MaintenanceSettingRow) => {
    const ok = await sendRequest(row.type, { method: 'DELETE' })
    if (!ok) return
    void messageApi.success(`${row.typeName}を既定に戻しました`)
    onChanged()
  }

  return (
    <>
      {contextHolder}
      <Typography.Paragraph type="secondary">
        ユーザーがこのバイクで変えた点検間隔と通知の設定です。「既定のまま」の項目は既定の点検間隔で点検予定を出します。通知オフの項目は点検予定に出ません。
      </Typography.Paragraph>
      <Table<MaintenanceSettingRow>
        dataSource={rows}
        rowKey="type"
        pagination={false}
        size="small"
        scroll={{ x: true }}
      >
        <Table.Column title="カテゴリ" dataIndex="categoryName" />
        <Table.Column title="項目" dataIndex="typeName" />
        <Table.Column
          title="既定"
          render={(_: unknown, row: MaintenanceSettingRow) =>
            formatMaintenanceInterval(
              row.defaultMileageInterval,
              row.defaultPeriodMonths
            )
          }
        />
        <Table.Column
          title="このバイクの設定"
          render={(_: unknown, row: MaintenanceSettingRow) =>
            row.setting ? (
              <Space size={4}>
                {formatMaintenanceInterval(
                  row.setting.recommendedMileageInterval,
                  row.setting.recommendedPeriodMonths
                )}
                <Tag color="volcano">変更済み</Tag>
              </Space>
            ) : (
              <Typography.Text type="secondary">既定のまま</Typography.Text>
            )
          }
        />
        <Table.Column
          title="通知"
          render={(_: unknown, row: MaintenanceSettingRow) =>
            (row.setting?.isEnabled ?? true) ? (
              <Tag color="green">オン</Tag>
            ) : (
              <Tag>オフ</Tag>
            )
          }
        />
        <Table.Column
          title="更新日時"
          render={(_: unknown, row: MaintenanceSettingRow) =>
            row.setting ? (
              <DateField
                value={row.setting.updatedAt}
                format="YYYY/MM/DD HH:mm"
              />
            ) : (
              '—'
            )
          }
        />
        <Table.Column
          title="操作"
          render={(_: unknown, row: MaintenanceSettingRow) => (
            <Space>
              <Button size="small" onClick={() => openEditor(row)}>
                編集
              </Button>
              {row.setting && (
                <Popconfirm
                  title="既定に戻しますか？"
                  description={`${row.typeName}の設定を消し、既定の点検間隔と通知オンに戻します`}
                  okText="戻す"
                  cancelText="キャンセル"
                  onConfirm={() => handleReset(row)}
                >
                  <Button size="small" danger>
                    既定に戻す
                  </Button>
                </Popconfirm>
              )}
            </Space>
          )}
        />
      </Table>

      <Modal
        title={editing ? `${editing.typeName}の点検間隔` : undefined}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        okText="保存"
        cancelText="キャンセル"
        confirmLoading={submitting}
        destroyOnHidden
      >
        {editing && (
          <Form
            key={editing.type}
            form={form}
            layout="vertical"
            onFinish={(values) => void handleSave(values)}
            style={{ marginTop: 16 }}
          >
            <Typography.Paragraph type="secondary">
              既定:{' '}
              {formatMaintenanceInterval(
                editing.defaultMileageInterval,
                editing.defaultPeriodMonths
              )}
            </Typography.Paragraph>
            <Form.Item
              label="走行距離の間隔（km）"
              name="recommendedMileageInterval"
              extra="空欄にすると走行距離の目安なしになります"
              rules={[
                {
                  type: 'number',
                  min: MILEAGE_MIN,
                  max: MILEAGE_MAX,
                  message: `走行距離は${MILEAGE_MIN.toLocaleString('ja-JP')}〜${MILEAGE_MAX.toLocaleString('ja-JP')}kmで入力してください`,
                },
                createIntegerRule('走行距離'),
              ]}
            >
              <InputNumber style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item
              label="期間の間隔（ヶ月）"
              name="recommendedPeriodMonths"
              extra="空欄にすると期間の目安なしになります"
              rules={[
                {
                  type: 'number',
                  min: PERIOD_MIN,
                  max: PERIOD_MAX,
                  message: `期間は${PERIOD_MIN}〜${PERIOD_MAX}ヶ月で入力してください`,
                },
                createIntegerRule('期間'),
              ]}
            >
              <InputNumber style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="isEnabled" valuePropName="checked">
              <Checkbox>この項目を通知する</Checkbox>
            </Form.Item>
          </Form>
        )}
      </Modal>
    </>
  )
}
