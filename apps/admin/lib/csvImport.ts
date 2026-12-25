/** UTF-8のBOM（Excelで文字化けさせないためにテンプレートへ付与する） */
export const UTF8_BOM = '\uFEFF'

/** CSV取り込みで1回に受け付ける最大データ行数 */
export const CSV_IMPORT_MAX_ROWS = 1000

/** CSV取り込みで受け付ける最大ファイルサイズ（バイト） */
export const CSV_IMPORT_MAX_BYTES = 1024 * 1024

export type CsvImportError<Column extends string = string> = {
  /** データ行番号（ヘッダー行を除いて1始まり）。ファイル全体のエラーは null */
  row: number | null
  /** エラー対象の列。特定の列に紐づかない場合は null */
  column: Column | null
  message: string
}

export type CsvImportValidationResult<Item, Column extends string = string> = {
  /** データ行数（ヘッダー行を除く） */
  totalRows: number
  /** 登録予定の内容（エラーのない行） */
  items: Item[]
  errors: CsvImportError<Column>[]
}

export type CsvImportResult<
  Item,
  Column extends string = string,
> = CsvImportValidationResult<Item, Column> & {
  /** 登録件数。エラーがあり登録しなかった場合は 0 */
  createdCount: number
}
