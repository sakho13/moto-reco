import {
  findNearbyParkingPlaces,
  PARKING_DUPLICATE_RADIUS_METERS,
} from '@repo/shared-domain'
import type { ParkingPlaceFields } from '@repo/shared-types'
import type {
  CsvImportError,
  CsvImportResult,
  CsvImportValidationResult,
} from '@/lib/csvImport'
import {
  PARKING_PLACE_CSV_COLUMNS,
  PARKING_PLACE_CSV_REQUIRED_COLUMNS,
  type ParkingPlaceCsvColumn,
  parseAllowNearby,
  parseParkingPlaceCsvRow,
} from '@/lib/parkingPlaceCsv'
import { readCsvRecords } from '../csv/readCsvRecords'
import type { IParkingPlaceAdminRepository } from '../interfaces/IParkingPlaceAdminRepository'

export type ParkingPlaceCsvError = CsvImportError<ParkingPlaceCsvColumn>
export type ParkingPlaceCsvPreviewItem = ParkingPlaceFields & { row: number }
export type ParkingPlaceCsvValidationResult = CsvImportValidationResult<
  ParkingPlaceCsvPreviewItem,
  ParkingPlaceCsvColumn
>
export type ParkingPlaceCsvImportResult = CsvImportResult<
  ParkingPlaceCsvPreviewItem,
  ParkingPlaceCsvColumn
>

type ParsedRow = { row: number; data: ParkingPlaceFields; allowNearby: boolean }

const isCsvColumn = (value: unknown): value is ParkingPlaceCsvColumn =>
  (PARKING_PLACE_CSV_COLUMNS as readonly unknown[]).includes(value)

/**
 * 管理画面の駐車場・宿泊施設のCSV一括登録を扱うサービス
 *
 * @remarks
 * 1件でもエラーがある場合は登録を行わない。
 * `importCsv` はトランザクション内のリポジトリで呼び出すこと。
 */
export class ParkingPlaceCsvImportService {
  constructor(private readonly _repository: IParkingPlaceAdminRepository) {}

  /**
   * CSVを検証し、登録予定の内容とエラーを返す（登録は行わない）
   */
  async validate(csv: Uint8Array): Promise<ParkingPlaceCsvValidationResult> {
    const read = readCsvRecords(csv, {
      columns: PARKING_PLACE_CSV_COLUMNS,
      requiredColumns: PARKING_PLACE_CSV_REQUIRED_COLUMNS,
    })
    if ('messages' in read) {
      return {
        totalRows: read.totalRows,
        items: [],
        errors: read.messages.map((message) => ({
          row: null,
          column: null,
          message,
        })),
      }
    }

    const { parsedRows, errors } = this._parseRows(read.records)
    const nearbyErrors = await this._findNearbyErrors(parsedRows)
    const nearbyRows = new Set(nearbyErrors.map(({ row }) => row))

    return {
      totalRows: read.records.length,
      items: parsedRows
        .filter(({ row }) => !nearbyRows.has(row))
        .map(({ row, data }) => ({ row, ...data })),
      errors: [...errors, ...nearbyErrors].sort(
        (a, b) => (a.row ?? 0) - (b.row ?? 0)
      ),
    }
  }

  /**
   * CSVを検証し、エラーがなければ一括登録する
   */
  async importCsv(
    csv: Uint8Array,
    createdByUserId: string
  ): Promise<ParkingPlaceCsvImportResult> {
    const result = await this.validate(csv)
    if (result.errors.length > 0 || result.items.length === 0) {
      return { ...result, createdCount: 0 }
    }
    const createdCount = await this._repository.createPlaces(
      result.items.map(({ row: _, ...place }) => place),
      createdByUserId
    )
    return { ...result, createdCount }
  }

  private _parseRows(records: Record<ParkingPlaceCsvColumn, string>[]): {
    parsedRows: ParsedRow[]
    errors: ParkingPlaceCsvError[]
  } {
    const parsedRows: ParsedRow[] = []
    const errors: ParkingPlaceCsvError[] = []

    records.forEach((record, index) => {
      const row = index + 1
      const parsed = parseParkingPlaceCsvRow(record)
      const allowNearby = parseAllowNearby(record.allowNearby)

      for (const issue of parsed.error?.issues ?? []) {
        const column = issue.path[0]
        errors.push({
          row,
          column: isCsvColumn(column) ? column : null,
          message: issue.message,
        })
      }
      if (allowNearby === null) {
        errors.push({
          row,
          column: 'allowNearby',
          message: 'true / false / 1 / 0 のいずれかで入力してください',
        })
      }
      if (parsed.success && allowNearby !== null) {
        parsedRows.push({ row, data: parsed.data, allowNearby })
      }
    })

    return { parsedRows, errors }
  }

  /** 登録済みの場所か、CSVの前の行と近すぎる行をエラーにする */
  private async _findNearbyErrors(
    rows: ParsedRow[]
  ): Promise<ParkingPlaceCsvError[]> {
    const targets = rows.filter(({ allowNearby }) => !allowNearby)
    const registered = await this._repository.findNearbyCandidates(
      targets.map(({ data }) => data)
    )

    return targets.flatMap(({ row, data }) => {
      const previousRows = rows
        .filter((other) => other.row < row)
        .map((other) => ({
          ...other.data,
          name: `${other.row}行目「${other.data.name}」`,
        }))
      const [nearest] = findNearbyParkingPlaces(
        data,
        [
          ...registered.map((place) => ({
            ...place,
            name: `登録済みの「${place.name}」`,
          })),
          ...previousRows,
        ].filter(({ kind }) => kind === data.kind)
      )
      if (!nearest) return []
      return [
        {
          row,
          column: null,
          message: `${nearest.place.name}と${nearest.distanceMeters}mしか離れていません（${PARKING_DUPLICATE_RADIUS_METERS}m以内）。別の場所なら、allowNearby列をtrueにしてください`,
        },
      ]
    })
  }
}
