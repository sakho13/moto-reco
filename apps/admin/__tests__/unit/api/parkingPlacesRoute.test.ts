import { NextRequest, NextResponse } from 'next/server'
import { beforeEach, describe, expect, test, vi } from 'vitest'

const requireAdmin = vi.fn()
const mParkingPlace = {
  findMany: vi.fn(),
  count: vi.fn(),
  create: vi.fn(),
  updateMany: vi.fn(),
}
const tParkingPlaceFlag = { updateMany: vi.fn() }
const tx = { mParkingPlace, tParkingPlaceFlag }

vi.mock('@/lib/api/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/auth')>()),
  requireAdmin,
}))
vi.mock('@repo/firebase-auth-server', () => ({}))
vi.mock('@repo/database', () => ({
  prisma: {
    ...tx,
    $transaction: (run: (client: typeof tx) => unknown) => run(tx),
  },
}))

const list = await import('@/app/api/admin/parking-places/route')
const detail = await import('@/app/api/admin/parking-places/[id]/route')
const moderation = await import(
  '@/app/api/admin/parking-places/[id]/moderation/route'
)
const importRoute = await import('@/app/api/admin/parking-places/import/route')

const request = (path = '', method = 'GET', body?: unknown) =>
  new NextRequest(`http://localhost/api/admin/parking-places${path}`, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
const params = { params: Promise.resolve({ id: 'p1' }) }
const PLACE = {
  kind: 'PARKING',
  name: '駅前駐車場',
  latitude: 35,
  longitude: 139,
}
const RESOLVE_FLAGS = {
  where: { placeId: 'p1', resolvedAt: null },
  data: { resolvedAt: expect.any(Date) },
}

beforeEach(() => {
  vi.clearAllMocks()
  requireAdmin.mockResolvedValue({ ctx: { uid: 'uid', userId: 'admin-id' } })
  mParkingPlace.findMany.mockResolvedValue([])
  mParkingPlace.count.mockResolvedValue(0)
  mParkingPlace.create.mockResolvedValue({ id: 'new' })
  mParkingPlace.updateMany.mockResolvedValue({ count: 1 })
})

test('管理者でなければ、どのAPIも使えない', async () => {
  requireAdmin.mockImplementation(async () => ({
    error: NextResponse.json({}, { status: 403 }),
  }))
  const responses = await Promise.all([
    list.GET(request()),
    list.POST(request('', 'POST', PLACE)),
    detail.GET(request('/p1'), params),
    detail.PATCH(request('/p1', 'PATCH', PLACE), params),
    detail.DELETE(request('/p1', 'DELETE'), params),
    moderation.POST(request('/p1/moderation', 'POST', {}), params),
    importRoute.POST(request('/import', 'POST', {})),
  ])
  expect(responses.map((res) => res.status)).toEqual(Array(7).fill(403))
  expect(mParkingPlace.create).not.toHaveBeenCalled()
  expect(mParkingPlace.updateMany).not.toHaveBeenCalled()
})

describe('一覧', () => {
  const getWhere = async (query: string) => {
    await list.GET(request(query))
    return mParkingPlace.findMany.mock.calls.at(-1)?.[0].where
  }

  test('指定がなければ、削除済みを除く', async () => {
    expect(await getWhere('')).toEqual({ deletedAt: null })
  })

  test('状態・種類・未対応の通報で絞り込む', async () => {
    expect(await getWhere('?status=HIDDEN&kind=LODGING&flagged=true')).toEqual({
      deletedAt: null,
      isHidden: true,
      kind: 'LODGING',
      flags: { some: { resolvedAt: null } },
    })
    expect(await getWhere('?status=DELETED')).toEqual({
      deletedAt: { not: null },
    })
  })
})

describe('登録', () => {
  const NEARBY = { ...PLACE, id: 'p0', name: '既存', latitude: 35.0001 }

  test('近くに場所がなければ、登録者を付けて登録する', async () => {
    const res = await list.POST(request('', 'POST', PLACE))
    expect(res.status).toBe(201)
    expect(mParkingPlace.create.mock.calls[0]?.[0].data).toMatchObject({
      ...PLACE,
      createdByUserId: 'admin-id',
    })
  })

  test('近くに場所があれば候補を返し、force を付けると登録する', async () => {
    mParkingPlace.findMany.mockResolvedValue([NEARBY])
    const res = await list.POST(request('', 'POST', PLACE))
    expect(res.status).toBe(409)
    expect((await res.json()).details.candidates).toEqual([
      { placeId: 'p0', name: '既存', distanceMeters: 11 },
    ])
    expect(mParkingPlace.create).not.toHaveBeenCalled()

    const forced = await list.POST(
      request('', 'POST', { ...PLACE, force: true })
    )
    expect(forced.status).toBe(201)
  })

  test('項目が正しくなければ400になる', async () => {
    const res = await list.POST(request('', 'POST', { ...PLACE, name: '' }))
    expect(res.status).toBe(400)
    expect((await res.json()).message).toBe('名前は必須です')
  })
})

describe('編集・削除', () => {
  test('削除済みの場所は編集できない', async () => {
    mParkingPlace.updateMany.mockResolvedValue({ count: 0 })
    const res = await detail.PATCH(request('/p1', 'PATCH', PLACE), params)
    expect(res.status).toBe(404)
    expect(mParkingPlace.updateMany.mock.calls[0]?.[0].where).toEqual({
      id: 'p1',
      deletedAt: null,
    })
  })

  test('削除は行を残し、未対応の通報を対応済みにする', async () => {
    const res = await detail.DELETE(request('/p1', 'DELETE'), params)
    expect(res.status).toBe(200)
    expect(mParkingPlace.updateMany).toHaveBeenCalledWith({
      where: { id: 'p1', deletedAt: null },
      data: { deletedAt: expect.any(Date) },
    })
    expect(tParkingPlaceFlag.updateMany).toHaveBeenCalledWith(RESOLVE_FLAGS)
  })
})

describe('公開・非表示', () => {
  const moderate = (action: unknown) =>
    moderation.POST(request('/p1/moderation', 'POST', { action }), params)

  test.each([
    ['PUBLISH', { isHidden: false, deletedAt: null }],
    ['HIDE', { isHidden: true }],
  ])('%s は状態を変え、未対応の通報を対応済みにする', async (action, data) => {
    expect((await moderate(action)).status).toBe(200)
    expect(mParkingPlace.updateMany.mock.calls[0]?.[0].data).toEqual(data)
    expect(tParkingPlaceFlag.updateMany).toHaveBeenCalledWith(RESOLVE_FLAGS)
  })

  test('決められた操作以外は400、場所がなければ404になる', async () => {
    expect((await moderate('DELETE')).status).toBe(400)
    mParkingPlace.updateMany.mockResolvedValue({ count: 0 })
    expect((await moderate('HIDE')).status).toBe(404)
    expect(tParkingPlaceFlag.updateMany).not.toHaveBeenCalled()
  })
})
