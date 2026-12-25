'use client'

import { CsvImportPanel } from '@/components/CsvImportPanel'
import type { ParkingPlaceCsvPreviewItem } from '@/lib/api/server/services/ParkingPlaceCsvImportService'
import {
  PARKING_PLACE_KIND_LABELS,
  PARKING_RESERVATION_LABELS,
} from '@/lib/parkingPlace'
import {
  buildParkingPlaceCsvTemplate,
  PARKING_PLACE_CSV_OPTIONAL_COLUMNS,
  PARKING_PLACE_CSV_REQUIRED_COLUMNS,
} from '@/lib/parkingPlaceCsv'

export default function ParkingPlaceImportPage() {
  return (
    <CsvImportPanel<ParkingPlaceCsvPreviewItem>
      resource="parking-places"
      label="駐車場・宿泊施設"
      requiredColumns={PARKING_PLACE_CSV_REQUIRED_COLUMNS}
      optionalColumns={PARKING_PLACE_CSV_OPTIONAL_COLUMNS}
      description="kind（種類）・reservation（駐車の予約）・lodgingParkingLocation（宿泊施設の駐車場所）は、enum値（例: PARKING）か日本語名（例: 駐車場）で、isAllDay（24時間）はtrue / falseで指定します。30m以内に同じ種類の場所がある行はエラーになります。別の場所なら、allowNearbyをtrueにしてください。"
      buildTemplate={buildParkingPlaceCsvTemplate}
      previewColumns={[
        {
          title: '種類',
          dataIndex: 'kind',
          render: (v: ParkingPlaceCsvPreviewItem['kind']) =>
            PARKING_PLACE_KIND_LABELS[v],
        },
        { title: '名前', dataIndex: 'name' },
        {
          title: '位置',
          render: (_, item) => `${item.latitude}, ${item.longitude}`,
        },
        {
          title: '住所',
          dataIndex: 'address',
          render: (v: string | null) => v ?? '—',
        },
        {
          title: '駐車の予約',
          dataIndex: 'reservation',
          render: (v: ParkingPlaceCsvPreviewItem['reservation']) =>
            v ? PARKING_RESERVATION_LABELS[v] : '—',
        },
      ]}
    />
  )
}
