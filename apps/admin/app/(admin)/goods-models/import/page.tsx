'use client'

import { Tag } from 'antd'
import { CsvImportPanel } from '@/components/CsvImportPanel'
import type { GoodsModelCsvPreviewItem } from '@/lib/api/server/services/GoodsModelCsvImportService'
import { getGoodsCategoryLabel } from '@/lib/goodsCategory'
import {
  buildGoodsModelCsvTemplate,
  GOODS_MODEL_CSV_OPTIONAL_COLUMNS,
  GOODS_MODEL_CSV_REQUIRED_COLUMNS,
} from '@/lib/goodsModelCsv'

export default function GoodsModelImportPage() {
  return (
    <CsvImportPanel<GoodsModelCsvPreviewItem>
      resource="goods-models"
      label="グッズ型番"
      requiredColumns={GOODS_MODEL_CSV_REQUIRED_COLUMNS}
      optionalColumns={GOODS_MODEL_CSV_OPTIONAL_COLUMNS}
      description="メーカーは会社名で、カテゴリはenum値（例: HELMET）または日本語名（例: ヘルメット）で、販売開始日はYYYY-MM-DDで指定します。"
      buildTemplate={buildGoodsModelCsvTemplate}
      previewColumns={[
        { title: 'メーカー', dataIndex: 'manufacturerName' },
        { title: '商品名', dataIndex: 'name' },
        { title: '型番', dataIndex: 'modelNumber' },
        {
          title: 'カテゴリ',
          dataIndex: 'category',
          render: (v: string) => <Tag>{getGoodsCategoryLabel(v)}</Tag>,
        },
        {
          title: '有効',
          dataIndex: 'isActive',
          render: (v: boolean) => (
            <Tag color={v ? 'green' : 'default'}>{v ? '有効' : '無効'}</Tag>
          ),
        },
      ]}
    />
  )
}
