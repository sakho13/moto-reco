'use client'

import { DownloadOutlined, InboxOutlined } from '@ant-design/icons'
import { useInvalidate } from '@refinedev/core'
import {
  Alert,
  App,
  Button,
  Card,
  Space,
  Table,
  type TableColumnsType,
  Typography,
  Upload,
} from 'antd'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { type ReactNode, useState } from 'react'
import { buildAdminIdTokenHeader } from '@/lib/adminIdToken'
import {
  CSV_IMPORT_MAX_BYTES,
  CSV_IMPORT_MAX_ROWS,
  type CsvImportError,
  type CsvImportResult,
  type CsvImportValidationResult,
} from '@/lib/csvImport'
import { getFirebaseAuth } from '@/lib/firebase/config'

type Props<Item> = {
  /** 取り込み先のリソース名。一覧のパスとAPIのパスに使う */
  resource: string
  /** 登録するものの名前（例: グッズ型番） */
  label: string
  requiredColumns: readonly string[]
  optionalColumns: readonly string[]
  /** 列の書き方の説明 */
  description: ReactNode
  buildTemplate: () => string
  /** 登録予定の表の列 */
  previewColumns: TableColumnsType<Item>
}

const postCsv = async (
  resource: string,
  file: File,
  dryRun: boolean
): Promise<{ status: number; body: unknown }> => {
  const token = await getFirebaseAuth().currentUser?.getIdToken()
  if (!token) throw new Error('認証情報を取得できませんでした')
  const res = await fetch(
    `/api/admin/${resource}/import${dryRun ? '?dryRun=true' : ''}`,
    {
      method: 'POST',
      headers: {
        ...buildAdminIdTokenHeader(token),
        'Content-Type': 'text/csv',
      },
      body: file,
    }
  )
  const body: unknown = await res.json().catch(() => null)
  return { status: res.status, body }
}

const isValidationResult = <Item,>(
  body: unknown
): body is CsvImportValidationResult<Item> =>
  typeof body === 'object' &&
  body !== null &&
  'errors' in body &&
  'items' in body

const getErrorMessage = (body: unknown, fallback: string): string =>
  typeof body === 'object' &&
  body !== null &&
  'message' in body &&
  typeof body.message === 'string'
    ? body.message
    : fallback

const downloadCsv = (content: string, fileName: string) => {
  const url = URL.createObjectURL(
    new Blob([content], { type: 'text/csv;charset=utf-8' })
  )
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  a.click()
  URL.revokeObjectURL(url)
}

/**
 * CSVを検証してから一括登録する画面
 */
export function CsvImportPanel<Item extends { row: number }>({
  resource,
  label,
  requiredColumns,
  optionalColumns,
  description,
  buildTemplate,
  previewColumns,
}: Props<Item>) {
  const { message } = App.useApp()
  const router = useRouter()
  const invalidate = useInvalidate()

  const [file, setFile] = useState<File | null>(null)
  const [result, setResult] = useState<CsvImportValidationResult<Item> | null>(
    null
  )
  const [validating, setValidating] = useState(false)
  const [importing, setImporting] = useState(false)

  const validateFile = async (target: File) => {
    setFile(target)
    setResult(null)
    setValidating(true)
    try {
      const { body } = await postCsv(resource, target, true)
      if (isValidationResult<Item>(body)) {
        setResult(body)
      } else {
        void message.error(getErrorMessage(body, 'CSVの検証に失敗しました'))
      }
    } catch (e) {
      void message.error(
        e instanceof Error ? e.message : 'CSVの検証に失敗しました'
      )
    } finally {
      setValidating(false)
    }
  }

  const handleImport = async () => {
    if (!file) return
    setImporting(true)
    try {
      const { status, body } = await postCsv(resource, file, false)
      if (status === 201 && isValidationResult<Item>(body)) {
        const { createdCount } = body as CsvImportResult<Item>
        void message.success(`${createdCount}件の${label}を登録しました`)
        await invalidate({ resource, invalidates: ['list'] })
        router.push(`/${resource}`)
        return
      }
      if (isValidationResult<Item>(body)) {
        // 検証後にデータが変わった場合などは最新の検証結果を表示する
        setResult(body)
      }
      void message.error(getErrorMessage(body, 'CSVの取り込みに失敗しました'))
    } catch (e) {
      void message.error(
        e instanceof Error ? e.message : 'CSVの取り込みに失敗しました'
      )
    } finally {
      setImporting(false)
    }
  }

  const hasErrors = (result?.errors.length ?? 0) > 0
  const canImport =
    !!result && !hasErrors && result.items.length > 0 && !validating

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Card
        title={`${label} CSV取り込み`}
        extra={<Link href={`/${resource}`}>一覧に戻る</Link>}
      >
        <Space direction="vertical" style={{ width: '100%' }}>
          <Typography.Paragraph style={{ marginBottom: 0 }}>
            UTF-8（BOM付き可）のCSVファイルを選択してください。1件でもエラーがある場合は登録されません。
            上限は{CSV_IMPORT_MAX_ROWS}行・
            {CSV_IMPORT_MAX_BYTES / 1024 / 1024}MBです。
          </Typography.Paragraph>
          <Typography.Text type="secondary">
            必須列: {requiredColumns.join(', ')} ／ 任意列:{' '}
            {optionalColumns.join(', ')}
          </Typography.Text>
          <Typography.Text type="secondary">{description}</Typography.Text>
          <div>
            <Button
              icon={<DownloadOutlined />}
              onClick={() =>
                downloadCsv(buildTemplate(), `${resource}-template.csv`)
              }
            >
              テンプレートをダウンロード
            </Button>
          </div>
          <Upload.Dragger
            accept=".csv,text/csv"
            maxCount={1}
            showUploadList={false}
            disabled={validating || importing}
            beforeUpload={(selected) => {
              void validateFile(selected)
              return false
            }}
          >
            <p className="ant-upload-drag-icon">
              <InboxOutlined />
            </p>
            <p className="ant-upload-text">
              {file
                ? file.name
                : 'クリックまたはドラッグ＆ドロップでCSVファイルを選択'}
            </p>
          </Upload.Dragger>
        </Space>
      </Card>

      {(validating || result) && (
        <Card title="検証結果" loading={validating}>
          {result && (
            <Space direction="vertical" style={{ width: '100%' }}>
              {hasErrors ? (
                <Alert
                  type="error"
                  showIcon
                  message={`${result.errors.length}件のエラーがあります。CSVを修正して再度選択してください。`}
                  description={`データ行: ${result.totalRows}件 ／ エラーのない行: ${result.items.length}件`}
                />
              ) : (
                <Alert
                  type="success"
                  showIcon
                  message={`${result.items.length}件を登録できます`}
                />
              )}

              {hasErrors && (
                <Table<CsvImportError>
                  dataSource={result.errors}
                  rowKey={({ row, column, message }) =>
                    `${row}-${column}-${message}`
                  }
                  size="small"
                  pagination={{ pageSize: 50 }}
                  scroll={{ x: true }}
                >
                  <Table.Column<CsvImportError>
                    title="行"
                    dataIndex="row"
                    width={80}
                    render={(v: number | null) => v ?? 'ファイル'}
                  />
                  <Table.Column<CsvImportError>
                    title="列"
                    dataIndex="column"
                    width={160}
                    render={(v: string | null) => v ?? '—'}
                  />
                  <Table.Column<CsvImportError>
                    title="内容"
                    dataIndex="message"
                  />
                </Table>
              )}

              {result.items.length > 0 && (
                <>
                  <Typography.Title level={5} style={{ marginTop: 16 }}>
                    登録予定
                  </Typography.Title>
                  <Table<Item>
                    dataSource={result.items}
                    columns={[
                      { title: '行', dataIndex: 'row', width: 80 },
                      ...previewColumns,
                    ]}
                    rowKey="row"
                    size="small"
                    pagination={{ pageSize: 50 }}
                    scroll={{ x: true }}
                  />
                </>
              )}

              <div>
                <Button
                  type="primary"
                  disabled={!canImport}
                  loading={importing}
                  onClick={() => void handleImport()}
                >
                  取り込み実行
                </Button>
              </div>
            </Space>
          )}
        </Card>
      )}
    </Space>
  )
}
