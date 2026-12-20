import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { ResendEmailRepository } from '@repo/email'

const message = {
  to: 'rider@example.com',
  subject: '件名',
  html: '<p>本文</p>',
}

describe('ResendEmailRepository', () => {
  const fetchMock = vi.fn()

  const sentBody = () => JSON.parse(fetchMock.mock.calls[0]?.[1].body)

  beforeEach(() => {
    fetchMock.mockReset().mockResolvedValue(Response.json({ id: 'email-1' }))
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  test('メールに付けたヘッダーを Resend に渡す', async () => {
    const headers = { 'List-Unsubscribe': '<https://example.com>' }

    await new ResendEmailRepository('test-key').send({ ...message, headers })

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(sentBody()).toMatchObject({
      to: ['rider@example.com'],
      subject: '件名',
      headers,
    })
  })

  test('ヘッダーがないメールも送れる', async () => {
    await new ResendEmailRepository('test-key').send(message)

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(sentBody()).not.toHaveProperty('headers')
  })
})
