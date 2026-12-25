import type {
  CsvImportError,
  CsvImportResult,
  CsvImportValidationResult,
} from '@/lib/csvImport'
import {
  GOODS_MODEL_CSV_COLUMNS,
  GOODS_MODEL_CSV_REQUIRED_COLUMNS,
  type GoodsCategoryValue,
  type GoodsModelCsvColumn,
  type GoodsModelCsvRow,
  GoodsModelCsvRowSchema,
} from '@/lib/goodsModelCsv'
import { readCsvRecords } from '../csv/readCsvRecords'
import type {
  GoodsModelCreateInput,
  IGoodsModelCsvImportRepository,
} from '../interfaces/IGoodsModelCsvImportRepository'

export type GoodsModelCsvError = CsvImportError<GoodsModelCsvColumn>

export type GoodsModelCsvPreviewItem = {
  row: number
  manufacturerName: string
  modelNumber: string
  name: string
  category: GoodsCategoryValue
  isActive: boolean
}

export type GoodsModelCsvValidationResult = CsvImportValidationResult<
  GoodsModelCsvPreviewItem,
  GoodsModelCsvColumn
>

export type GoodsModelCsvImportResult = CsvImportResult<
  GoodsModelCsvPreviewItem,
  GoodsModelCsvColumn
>

type ValidatedRow = {
  row: number
  data: GoodsModelCsvRow
  goodsManufacturerId: string
}

const isCsvColumn = (value: string): value is GoodsModelCsvColumn =>
  (GOODS_MODEL_CSV_COLUMNS as readonly string[]).includes(value)

/**
 * 管理画面のグッズ型番CSV一括登録を扱うサービス
 *
 * @remarks
 * 1件でもエラーがある場合は登録を行わない（全件成功 or 全件取り消し）。
 * `importCsv` はトランザクション内のリポジトリで呼び出すこと。
 */
export class GoodsModelCsvImportService {
  constructor(private readonly _repository: IGoodsModelCsvImportRepository) {}

  /**
   * CSVを検証し、登録予定の内容とエラーを返す（登録は行わない）
   */
  async validate(csv: Uint8Array): Promise<GoodsModelCsvValidationResult> {
    const { result } = await this._validate(csv)
    return result
  }

  /**
   * CSVを検証し、エラーがなければ一括登録する
   */
  async importCsv(csv: Uint8Array): Promise<GoodsModelCsvImportResult> {
    const { result, validRows } = await this._validate(csv)
    if (result.errors.length > 0 || validRows.length === 0) {
      return { ...result, createdCount: 0 }
    }

    const inputs: GoodsModelCreateInput[] = validRows.map(
      ({ data, goodsManufacturerId }) => ({
        goodsManufacturerId,
        modelNumber: data.modelNumber,
        name: data.name,
        category: data.category,
        imageUrl: data.imageUrl ?? null,
        description: data.description ?? null,
        releaseDate: data.releaseDate ?? null,
        amazonAsin: data.amazonAsin ?? null,
        rakutenItemId: data.rakutenItemId ?? null,
        officialUrl: data.officialUrl ?? null,
        isActive: data.isActive,
      })
    )
    const createdCount = await this._repository.createGoodsModels(inputs)
    return { ...result, createdCount }
  }

  private async _validate(csv: Uint8Array): Promise<{
    result: GoodsModelCsvValidationResult
    validRows: ValidatedRow[]
  }> {
    const read = readCsvRecords(csv, {
      columns: GOODS_MODEL_CSV_COLUMNS,
      requiredColumns: GOODS_MODEL_CSV_REQUIRED_COLUMNS,
    })
    if ('messages' in read) {
      return {
        result: {
          totalRows: read.totalRows,
          items: [],
          errors: read.messages.map((message) => ({
            row: null,
            column: null,
            message,
          })),
        },
        validRows: [],
      }
    }
    const { records } = read

    const errors: GoodsModelCsvError[] = []

    // 1. 各行の形式チェック
    const parsedRows: { row: number; data: GoodsModelCsvRow }[] = []
    records.forEach((record, index) => {
      const row = index + 1
      const parsed = GoodsModelCsvRowSchema.safeParse(record)
      if (parsed.success) {
        parsedRows.push({ row, data: parsed.data })
        return
      }
      for (const issue of parsed.error.issues) {
        const column = issue.path[0]
        errors.push({
          row,
          column:
            typeof column === 'string' && isCsvColumn(column) ? column : null,
          message: issue.message,
        })
      }
    })

    // 2. メーカー名の解決
    const names = [...new Set(parsedRows.map((r) => r.data.manufacturerName))]
    const companies = await this._repository.findCompaniesByNames(names)
    const companyByName = new Map(companies.map((c) => [c.name, c]))

    const resolvedRows: ValidatedRow[] = []
    for (const { row, data } of parsedRows) {
      const company = companyByName.get(data.manufacturerName)
      if (!company) {
        errors.push({
          row,
          column: 'manufacturerName',
          message: `メーカー「${data.manufacturerName}」は登録されていません`,
        })
        continue
      }
      if (!company.isGoodsManufacturer) {
        errors.push({
          row,
          column: 'manufacturerName',
          message: `「${data.manufacturerName}」はグッズメーカーとして登録されていません`,
        })
        continue
      }
      resolvedRows.push({ row, data, goodsManufacturerId: company.id })
    }

    // 3. CSV内の重複チェック（メーカー×型番）
    const keyOf = (goodsManufacturerId: string, modelNumber: string) =>
      `${goodsManufacturerId}\u0000${modelNumber}`
    const firstRowByKey = new Map<string, number>()
    const uniqueRows: ValidatedRow[] = []
    for (const resolved of resolvedRows) {
      const key = keyOf(resolved.goodsManufacturerId, resolved.data.modelNumber)
      const firstRow = firstRowByKey.get(key)
      if (firstRow !== undefined) {
        errors.push({
          row: resolved.row,
          column: 'modelNumber',
          message: `型番「${resolved.data.modelNumber}」は${firstRow}行目と重複しています`,
        })
        continue
      }
      firstRowByKey.set(key, resolved.row)
      uniqueRows.push(resolved)
    }

    // 4. 登録済みデータとの重複チェック
    const existingKeys = await this._repository.findExistingGoodsModelKeys(
      uniqueRows.map((r) => ({
        goodsManufacturerId: r.goodsManufacturerId,
        modelNumber: r.data.modelNumber,
      }))
    )
    const existingKeySet = new Set(
      existingKeys.map((k) => keyOf(k.goodsManufacturerId, k.modelNumber))
    )
    const validRows: ValidatedRow[] = []
    for (const r of uniqueRows) {
      if (
        existingKeySet.has(keyOf(r.goodsManufacturerId, r.data.modelNumber))
      ) {
        errors.push({
          row: r.row,
          column: 'modelNumber',
          message: `型番「${r.data.modelNumber}」は既に登録されています`,
        })
        continue
      }
      validRows.push(r)
    }

    errors.sort((a, b) => (a.row ?? 0) - (b.row ?? 0))

    return {
      result: {
        totalRows: records.length,
        items: validRows.map(({ row, data }) => ({
          row,
          manufacturerName: data.manufacturerName,
          modelNumber: data.modelNumber,
          name: data.name,
          category: data.category,
          isActive: data.isActive,
        })),
        errors,
      },
      validRows,
    }
  }
}
