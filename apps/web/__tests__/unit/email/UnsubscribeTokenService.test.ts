import { createHmac } from 'node:crypto'
import { describe, expect, test } from 'vitest'
import { UnsubscribeTokenService } from '@repo/email'

const SECRET = 'a'.repeat(32)

const encode = (value: string) => Buffer.from(value).toString('base64url')

describe('UnsubscribeTokenService', () => {
  const service = new UnsubscribeTokenService(SECRET)

  test('発行したトークンを検証すると、もとのユーザーIDを返す', () => {
    expect(service.verify(service.issue('user-1'))).toBe('user-1')
  })

  test('トークンはURLにそのまま使える文字だけでできている', () => {
    const token = service.issue('ユーザー/1?&=')

    expect(encodeURIComponent(token)).toBe(token)
    expect(service.verify(token)).toBe('ユーザー/1?&=')
  })

  test('ユーザーIDを差し替えたトークンは null になる', () => {
    const [, signature] = service.issue('user-1').split('.')

    expect(service.verify(`${encode('user-2')}.${signature}`)).toBeNull()
  })

  test('別のシークレットで署名したトークンは null になる', () => {
    const other = new UnsubscribeTokenService('b'.repeat(32))

    expect(service.verify(other.issue('user-1'))).toBeNull()
  })

  test('用途を含めずに署名したトークンは null になる', () => {
    const signature = createHmac('sha256', SECRET)
      .update('user-1')
      .digest('base64url')

    expect(service.verify(`${encode('user-1')}.${signature}`)).toBeNull()
  })

  test('種類を省略したトークンはメンテナンス通知のトークンとして検証できる', () => {
    expect(service.verify(service.issue('user-1'), 'maintenance')).toBe(
      'user-1'
    )
    expect(service.verify(service.issue('user-1', 'maintenance'))).toBe(
      'user-1'
    )
  })

  test('保険の満了通知のトークンは保険の満了通知として検証できる', () => {
    expect(
      service.verify(service.issue('user-1', 'insurance'), 'insurance')
    ).toBe('user-1')
  })

  test('ほかの種類のトークンでは検証を通らない', () => {
    expect(service.verify(service.issue('user-1', 'insurance'))).toBeNull()
    expect(service.verify(service.issue('user-1'), 'insurance')).toBeNull()
  })

  test.each([
    ['空文字', ''],
    ['区切りがない', 'abc'],
    ['署名が空', `${encode('user-1')}.`],
    ['ユーザーIDが空', '.abc'],
    ['署名が短い', `${encode('user-1')}.abc`],
    ['区切りが多い', `${service.issue('user-1')}.abc`],
  ])('形式が正しくないトークンは null になる（%s）', (_label, token) => {
    expect(service.verify(token)).toBeNull()
  })

  test.each([
    ['未設定', undefined],
    ['空文字', ''],
    ['32文字未満', 'a'.repeat(31)],
  ])('シークレットが%sなら例外になる', (_label, secret) => {
    expect(() => new UnsubscribeTokenService(secret)).toThrow(
      'EMAIL_UNSUBSCRIBE_SECRET'
    )
  })
})
