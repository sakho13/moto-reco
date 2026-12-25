'use client'

import {
  Form,
  Input,
  InputNumber,
  Radio,
  type RadioChangeEvent,
  Select,
  Space,
} from 'antd'
import type { ClipboardEvent } from 'react'
import {
  PARKING_PLACE_ADDRESS_MAX,
  PARKING_PLACE_CAPACITY_MAX,
  PARKING_PLACE_FEE_NOTE_MAX,
  PARKING_PLACE_NAME_MAX,
} from '@repo/shared-types'
import {
  buildGoogleMapsUrl,
  LODGING_PARKING_LOCATION_LABELS,
  PARKING_PLACE_KIND_LABELS,
  PARKING_RESERVATION_LABELS,
  parseCoordinates,
  toOptions,
} from '@/lib/parkingPlace'

const UNKNOWN = 'UNKNOWN'

/**
 * 駐車場・宿泊施設の登録と編集で使う入力欄（antd の Form の中で使う）
 */
export function ParkingPlaceFormFields() {
  const form = Form.useFormInstance()
  const kind = Form.useWatch('kind', form)
  const latitude = Form.useWatch('latitude', form)
  const longitude = Form.useWatch('longitude', form)
  const hasPosition =
    typeof latitude === 'number' && typeof longitude === 'number'

  const pasteCoordinates = (e: ClipboardEvent) => {
    const coordinates = parseCoordinates(e.clipboardData.getData('text'))
    if (!coordinates) return
    e.preventDefault()
    form.setFieldsValue(coordinates)
  }

  return (
    <>
      <Form.Item
        label="種類"
        name="kind"
        rules={[{ required: true, message: '種類を選択してください' }]}
      >
        <Radio.Group options={toOptions(PARKING_PLACE_KIND_LABELS)} />
      </Form.Item>
      <Form.Item
        label="名前"
        name="name"
        rules={[
          {
            required: true,
            whitespace: true,
            message: '名前を入力してください',
          },
        ]}
      >
        <Input maxLength={PARKING_PLACE_NAME_MAX} />
      </Form.Item>
      <Form.Item
        label="位置"
        required
        extra={
          <>
            Google
            マップで入口を右クリックしてコピーした座標を、どちらかの欄に貼り付けると両方に入ります。
            {hasPosition && (
              <>
                {' '}
                <a
                  href={buildGoogleMapsUrl({ latitude, longitude })}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Google マップで確認
                </a>
              </>
            )}
          </>
        }
      >
        <Space align="start" wrap onPaste={pasteCoordinates}>
          <Form.Item
            name="latitude"
            noStyle
            rules={[{ required: true, message: '緯度を入力してください' }]}
          >
            <InputNumber
              aria-label="緯度"
              placeholder="緯度"
              min={-90}
              max={90}
              controls={false}
              style={{ width: 200 }}
            />
          </Form.Item>
          <Form.Item
            name="longitude"
            noStyle
            rules={[{ required: true, message: '経度を入力してください' }]}
          >
            <InputNumber
              aria-label="経度"
              placeholder="経度"
              min={-180}
              max={180}
              controls={false}
              style={{ width: 200 }}
            />
          </Form.Item>
        </Space>
      </Form.Item>
      <Form.Item label="住所" name="address">
        <Input maxLength={PARKING_PLACE_ADDRESS_MAX} />
      </Form.Item>
      <Form.Item
        label="24時間出し入れ"
        name="isAllDay"
        // ラジオボタンの値に null は使えないため、「不明」と読み替える
        getValueProps={(value: boolean | null | undefined) => ({
          value: value ?? UNKNOWN,
        })}
        getValueFromEvent={(e: RadioChangeEvent) =>
          e.target.value === UNKNOWN ? null : e.target.value
        }
      >
        <Radio.Group
          options={[
            { value: UNKNOWN, label: '不明' },
            { value: true, label: 'できる' },
            { value: false, label: 'できない' },
          ]}
        />
      </Form.Item>
      <Form.Item
        label="駐車の予約"
        name="reservation"
        extra="ユーザーの報告がある場所では、アプリには最も新しい報告の値が出ます。"
      >
        <Select
          allowClear
          placeholder="不明"
          options={toOptions(PARKING_RESERVATION_LABELS)}
        />
      </Form.Item>
      {kind === 'LODGING' && (
        <Form.Item label="駐車場所" name="lodgingParkingLocation">
          <Select
            allowClear
            placeholder="不明"
            options={toOptions(LODGING_PARKING_LOCATION_LABELS)}
          />
        </Form.Item>
      )}
      <Form.Item label="料金" name="feeNote">
        <Input
          maxLength={PARKING_PLACE_FEE_NOTE_MAX}
          placeholder="例: 1時間100円"
        />
      </Form.Item>
      <Form.Item label="台数" name="capacity">
        <InputNumber
          min={1}
          max={PARKING_PLACE_CAPACITY_MAX}
          precision={0}
          style={{ width: 200 }}
        />
      </Form.Item>
    </>
  )
}
