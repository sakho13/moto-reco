import { type NextRequest, NextResponse } from 'next/server'
import { prisma } from '@repo/database'
import { requireAdmin } from '@/lib/api/auth'
import { PrismaParkingPlaceAdminRepository } from '@/lib/api/server/repositories/PrismaParkingPlaceAdminRepository'
import { ParkingPlaceCsvImportService } from '@/lib/api/server/services/ParkingPlaceCsvImportService'
import { CSV_IMPORT_MAX_BYTES } from '@/lib/csvImport'

/**
 * 駐車場・宿泊施設をCSVで一括登録する
 *
 * @remarks
 * リクエストボディにCSVファイルの中身（UTF-8）をそのまま送る。
 * - `?dryRun=true`: 検証のみ行い、登録予定の内容とエラーを返す（200）
 * - それ以外: 検証してエラーがなければ全件登録する（201）。エラーがあれば何も登録しない（422）
 */
export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request)
  if ('error' in auth) return auth.error

  const contentLength = Number(request.headers.get('content-length') ?? 0)
  if (contentLength > CSV_IMPORT_MAX_BYTES) {
    return NextResponse.json(
      { message: 'ファイルサイズが上限を超えています' },
      { status: 413 }
    )
  }

  const csv = new Uint8Array(await request.arrayBuffer())
  if (request.nextUrl.searchParams.get('dryRun') === 'true') {
    const service = new ParkingPlaceCsvImportService(
      new PrismaParkingPlaceAdminRepository(prisma)
    )
    return NextResponse.json(await service.validate(csv))
  }

  const result = await prisma.$transaction((tx) =>
    new ParkingPlaceCsvImportService(
      new PrismaParkingPlaceAdminRepository(tx)
    ).importCsv(csv, auth.ctx.userId)
  )
  return NextResponse.json(result, {
    status: result.createdCount > 0 ? 201 : 422,
  })
}
