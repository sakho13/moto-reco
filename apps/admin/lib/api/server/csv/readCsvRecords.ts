import { CsvError, parse } from 'csv-parse/sync'
import { CSV_IMPORT_MAX_BYTES, CSV_IMPORT_MAX_ROWS } from '@/lib/csvImport'

type ReadCsvResult<Column extends string> =
  | { records: Record<Column, string>[] }
  | { messages: string[]; totalRows: number }

/**
 * CSV（UTF-8）を読み取り、列名をキーにした行の一覧にする
 *
 * @returns ファイル全体の問題（文字コード・列・行数など）があれば、その内容
 */
export function readCsvRecords<Column extends string>(
  csv: Uint8Array,
  options: { columns: readonly Column[]; requiredColumns: readonly Column[] }
): ReadCsvResult<Column> {
  const fail = (messages: string[], totalRows = 0) => ({ messages, totalRows })

  if (csv.byteLength > CSV_IMPORT_MAX_BYTES) {
    return fail([
      `ファイルサイズが上限（${CSV_IMPORT_MAX_BYTES / 1024 / 1024}MB）を超えています`,
    ])
  }

  const text = decodeUtf8(csv)
  if (text === null) {
    return fail([
      '文字コードがUTF-8ではありません。UTF-8（BOM付き可）で保存し直してください',
    ])
  }

  let rows: string[][]
  try {
    rows = parse(text, {
      bom: true,
      skip_empty_lines: true,
      skip_records_with_empty_values: true,
    }) as string[][]
  } catch (e) {
    const detail = e instanceof CsvError ? e.message : String(e)
    return fail([`CSVの解析に失敗しました: ${detail}`])
  }

  const [header, ...dataRows] = rows
  if (!header) return fail(['CSVが空です'])

  const names = header.map((name) => name.trim())
  const headerMessages = validateHeader(names, options)
  if (headerMessages.length > 0) return fail(headerMessages, dataRows.length)

  if (dataRows.length === 0) return fail(['データ行がありません'])
  if (dataRows.length > CSV_IMPORT_MAX_ROWS) {
    return fail(
      [
        `データ行数が上限（${CSV_IMPORT_MAX_ROWS}行）を超えています（${dataRows.length}行）`,
      ],
      dataRows.length
    )
  }

  return {
    records: dataRows.map(
      (row) =>
        // 任意列は省略できるため、ない列は空文字にそろえる
        Object.fromEntries(
          options.columns.map((column) => [
            column,
            row[names.indexOf(column)] ?? '',
          ])
        ) as Record<Column, string>
    ),
  }
}

/**
 * UTF-8としてデコードする（BOMは除去される）
 *
 * @returns UTF-8として不正なバイト列の場合は null
 */
function decodeUtf8(csv: Uint8Array): string | null {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(csv)
  } catch {
    return null
  }
}

function validateHeader(
  names: string[],
  options: { columns: readonly string[]; requiredColumns: readonly string[] }
): string[] {
  const messages: string[] = []

  const unknown = names.filter((name) => !options.columns.includes(name))
  if (unknown.length > 0) {
    messages.push(`不明な列があります: ${unknown.join(', ')}`)
  }

  const duplicated = [
    ...new Set(names.filter((name, i) => names.indexOf(name) !== i)),
  ]
  if (duplicated.length > 0) {
    messages.push(`列が重複しています: ${duplicated.join(', ')}`)
  }

  const missing = options.requiredColumns.filter(
    (column) => !names.includes(column)
  )
  if (missing.length > 0) {
    messages.push(`必須列がありません: ${missing.join(', ')}`)
  }

  return messages
}
