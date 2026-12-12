import { describe, expect, test } from 'vitest'
import { MAINTENANCE_ITEMS_MASTER } from '@repo/shared-types'
import {
  buildMaintenanceSettingRows,
  formatMaintenanceInterval,
} from '@/lib/maintenanceSettingRows'

describe('buildMaintenanceSettingRows()', () => {
  test('設定がなければ、定義の順に全項目を既定値で返す', () => {
    const rows = buildMaintenanceSettingRows([])

    expect(rows.map((row) => row.type)).toEqual(
      MAINTENANCE_ITEMS_MASTER.map((definition) => definition.type)
    )
    expect(rows.every((row) => row.setting === null)).toBe(true)
    expect(rows.find((row) => row.type === 'ENGINE_OIL')).toEqual({
      type: 'ENGINE_OIL',
      typeName: 'エンジンオイル',
      categoryName: 'エンジン',
      defaultMileageInterval: 3000,
      defaultPeriodMonths: 6,
      setting: null,
    })
  })

  test('設定のある項目には設定を付け、既定値はそのまま残す', () => {
    const setting = {
      type: 'ENGINE_OIL',
      recommendedMileageInterval: 5000,
      recommendedPeriodMonths: null,
      isEnabled: false,
      updatedAt: '2026-12-12T05:00:00.000Z',
    }

    const rows = buildMaintenanceSettingRows([setting])
    const engineOil = rows.find((row) => row.type === 'ENGINE_OIL')

    expect(engineOil?.setting).toEqual(setting)
    expect(engineOil?.defaultMileageInterval).toBe(3000)
    expect(engineOil?.defaultPeriodMonths).toBe(6)
    expect(rows.filter((row) => row.setting !== null)).toHaveLength(1)
  })

  test('定義にない種別の設定は含めない', () => {
    const rows = buildMaintenanceSettingRows([
      {
        type: 'UNKNOWN_TYPE',
        recommendedMileageInterval: 1000,
        recommendedPeriodMonths: 1,
        isEnabled: true,
        updatedAt: '2026-12-12T05:00:00.000Z',
      },
    ])

    expect(rows).toHaveLength(MAINTENANCE_ITEMS_MASTER.length)
    expect(rows.every((row) => row.setting === null)).toBe(true)
  })
})

describe('formatMaintenanceInterval()', () => {
  test('距離と期間を桁区切りつきで並べる', () => {
    expect(formatMaintenanceInterval(10000, 24)).toBe('10,000km / 24ヶ月')
  })

  test('片方が null のときはもう片方だけを返す', () => {
    expect(formatMaintenanceInterval(20000, null)).toBe('20,000km')
    expect(formatMaintenanceInterval(null, 24)).toBe('24ヶ月')
  })

  test('どちらも null のときは「目安なし」を返す', () => {
    expect(formatMaintenanceInterval(null, null)).toBe('目安なし')
  })
})
