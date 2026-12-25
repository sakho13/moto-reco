import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { IParkingPlaceAdminRepository } from '@/lib/api/server/interfaces/IParkingPlaceAdminRepository'
import { ParkingPlaceCsvImportService } from '@/lib/api/server/services/ParkingPlaceCsvImportService'
import { CSV_IMPORT_MAX_ROWS } from '@/lib/csvImport'
import { buildParkingPlaceCsvTemplate } from '@/lib/parkingPlaceCsv'

const HEADER = 'kind,name,latitude,longitude'
const FULL_HEADER = `${HEADER},address,isAllDay,reservation,feeNote,capacity,lodgingParkingLocation,allowNearby`
const toBytes = (...lines: string[]) =>
  new TextEncoder().encode(lines.join('\n'))

describe('ParkingPlaceCsvImportService', () => {
  const findNearbyCandidates =
    vi.fn<IParkingPlaceAdminRepository['findNearbyCandidates']>()
  const createPlaces = vi.fn<IParkingPlaceAdminRepository['createPlaces']>()
  const service = new ParkingPlaceCsvImportService({
    findNearbyCandidates,
    createPlaces,
  })

  beforeEach(() => {
    vi.clearAllMocks()
    findNearbyCandidates.mockResolvedValue([])
    createPlaces.mockImplementation(async (places) => places.length)
  })

  test('enum値でも日本語名でも読み取り、検証だけでは登録しない', async () => {
    const result = await service.validate(
      toBytes(
        FULL_HEADER,
        'PARKING,駅前駐車場,35.68,139.76,東京都,true,REQUIRED,1時間100円,10,,',
        '宿泊施設,ホテル,34.7,135.49,,0,一部の枠だけ必要,,,敷地内,'
      )
    )

    expect(result.errors).toEqual([])
    expect(result.items).toEqual([
      {
        row: 1,
        kind: 'PARKING',
        name: '駅前駐車場',
        latitude: 35.68,
        longitude: 139.76,
        address: '東京都',
        isAllDay: true,
        reservation: 'REQUIRED',
        feeNote: '1時間100円',
        capacity: 10,
        lodgingParkingLocation: null,
      },
      {
        row: 2,
        kind: 'LODGING',
        name: 'ホテル',
        latitude: 34.7,
        longitude: 135.49,
        address: null,
        isAllDay: false,
        reservation: 'PARTIAL',
        feeNote: null,
        capacity: null,
        lodgingParkingLocation: 'ON_SITE',
      },
    ])
    expect(createPlaces).not.toHaveBeenCalled()
  })

  test.each([
    ['種類がない', ',駐車場,35,139', 'kind', '種類は必須です'],
    ['種類が違う', '公園,駐車場,35,139', 'kind', '種類が正しくありません'],
    ['名前がない', 'PARKING, ,35,139', 'name', '名前は必須です'],
    ['緯度がない', 'PARKING,駐車場,,139', 'latitude', '位置は必須です'],
    [
      '緯度が範囲外',
      'PARKING,駐車場,139,35',
      'latitude',
      '緯度が正しくありません',
    ],
  ])('%sときは、行と列を示す', async (_, line, column, message) => {
    const result = await service.validate(toBytes(HEADER, line))
    expect(result.errors).toContainEqual({ row: 1, column, message })
    expect(result.items).toEqual([])
  })

  test.each([
    ['PARKING,駐車場,abc,139,,,,,,,', 'latitude'],
    ['PARKING,駐車場,35,139,,はい,,,,,', 'isAllDay'],
    ['PARKING,駐車場,35,139,,,たぶん,,,,', 'reservation'],
    ['PARKING,駐車場,35,139,,,,,1.5,,', 'capacity'],
    ['PARKING,駐車場,35,139,,,,,,敷地内,', 'lodgingParkingLocation'],
    ['PARKING,駐車場,35,139,,,,,,,はい', 'allowNearby'],
  ])('読み取れない値「%s」は %s のエラーになる', async (line, column) => {
    const { errors } = await service.validate(toBytes(FULL_HEADER, line))
    expect(errors.map((error) => error.column)).toEqual([column])
  })

  test('登録済みの場所やCSVの前の行と30m以内の、同じ種類の行はエラーになる', async () => {
    findNearbyCandidates.mockResolvedValue([
      {
        id: 'p1',
        name: '既存',
        kind: 'PARKING',
        latitude: 35,
        longitude: 139,
      },
    ])
    const result = await service.validate(
      toBytes(
        FULL_HEADER,
        'PARKING,A,35.0001,139,,,,,,,', // 既存から11m
        'LODGING,B,35.0001,139,,,,,,,', // 種類が違う
        'PARKING,C,36,140,,,,,,,',
        'PARKING,D,36.0001,140,,,,,,,', // 3行目から11m
        'PARKING,E,36.0001,140,,,,,,,true', // 許可した
        'PARKING,F,35.0004,139,,,,,,,' // 既存から44m
      )
    )

    expect(result.errors.map(({ row }) => row)).toEqual([1, 4])
    expect(result.errors[0]?.message).toContain(
      '登録済みの「既存」と11mしか離れていません'
    )
    expect(result.errors[1]?.message).toContain('3行目「C」と11m')
    expect(result.items.map(({ name }) => name)).toEqual(['B', 'C', 'E', 'F'])
  })

  test('エラーがなければ全件を登録し、1件でもあれば何も登録しない', async () => {
    const valid = 'PARKING,A,35,139'
    const ok = await service.importCsv(toBytes(HEADER, valid), 'admin-id')
    expect(ok.createdCount).toBe(1)
    expect(createPlaces).toHaveBeenCalledWith(
      [expect.not.objectContaining({ row: expect.anything() })],
      'admin-id'
    )

    createPlaces.mockClear()
    const ng = await service.importCsv(
      toBytes(HEADER, valid, 'PARKING,,36,139'),
      'admin-id'
    )
    expect(ng.createdCount).toBe(0)
    expect(createPlaces).not.toHaveBeenCalled()
  })

  test('列や行数の問題は、ファイル全体のエラーになる', async () => {
    const missing = await service.validate(toBytes('kind,name', 'PARKING,A'))
    expect(missing.errors).toEqual([
      {
        row: null,
        column: null,
        message: '必須列がありません: latitude, longitude',
      },
    ])

    const tooMany = await service.validate(
      toBytes(
        HEADER,
        ...Array.from(
          { length: CSV_IMPORT_MAX_ROWS + 1 },
          () => 'PARKING,A,1,1'
        )
      )
    )
    expect(tooMany.errors[0]?.message).toContain('データ行数が上限')
  })

  test('テンプレートは、そのまま取り込める', async () => {
    const result = await service.validate(
      new TextEncoder().encode(buildParkingPlaceCsvTemplate())
    )
    expect(result.errors).toEqual([])
    expect(result.items).toHaveLength(2)
  })
})
