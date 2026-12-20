import { describe, expect, test } from 'vitest'
import {
  formatDaysBeforeExample,
  formatInsuranceDaysBeforeExample,
  formatMileageBeforeExample,
  formatReminderTiming,
} from '@/components/notification-setting/reminderTiming'

describe('formatMileageBeforeExample', () => {
  test.each([
    ['500', '2,500km'],
    ['2900', '100km'],
  ])('%s のときは、間隔から引いた距離を返す', (value, expected) => {
    expect(formatMileageBeforeExample(value)).toBe(
      `例: 3,000kmごとのエンジンオイルなら、前回から${expected}で知らせます。`
    )
  })

  test.each(['3000', '5000'])(
    '例の点検間隔以上の %s では、間隔に達したときに知らせることを返す',
    (value) => {
      expect(formatMileageBeforeExample(value)).toBe(
        '例: 3,000kmごとのエンジンオイルには長すぎるため、前回から3,000kmで知らせます。'
      )
    }
  )

  test.each(['', ' ', '50', '5100', '500.5', 'abc'])(
    '空欄・範囲外の「%s」では null を返す',
    (value) => {
      expect(formatMileageBeforeExample(value)).toBeNull()
    }
  )
})

describe('formatDaysBeforeExample', () => {
  test('入力した日数の例を返す', () => {
    expect(formatDaysBeforeExample('14')).toBe(
      '例: 6ヶ月ごとのエンジンオイルなら、前回から6ヶ月後の14日前に知らせます。'
    )
  })

  test.each(['', '0', '61', '1.5'])(
    '空欄・範囲外の「%s」では null を返す',
    (value) => {
      expect(formatDaysBeforeExample(value)).toBeNull()
    }
  )
})

describe('formatInsuranceDaysBeforeExample', () => {
  test.each([
    ['30', '3月31日'],
    ['7', '4月23日'],
    ['90', '1月30日'],
  ])('%s日前なら、4月30日満了の例で知らせる日を返す', (value, expected) => {
    expect(formatInsuranceDaysBeforeExample(value)).toBe(
      `例: 満了日が4月30日なら、${expected}に知らせます。`
    )
  })

  test.each(['', '6', '91', '1.5'])(
    '空欄・範囲外の「%s」では null を返す',
    (value) => {
      expect(formatInsuranceDaysBeforeExample(value)).toBeNull()
    }
  )
})

describe('formatReminderTiming', () => {
  const setting = {
    inApp: true,
    email: true,
    mileageBefore: 1000,
    daysBefore: 30,
  }

  test('アプリ内かメールがオンなら、何km前・何日前を返す', () => {
    const expected = '点検時期の1,000km前か30日前に知らせます（全項目共通）。'
    expect(formatReminderTiming(setting)).toBe(expected)
    expect(formatReminderTiming({ ...setting, inApp: false })).toBe(expected)
    expect(formatReminderTiming({ ...setting, email: false })).toBe(expected)
  })

  test('両方オフなら、オフであることを返す', () => {
    expect(
      formatReminderTiming({ ...setting, inApp: false, email: false })
    ).toBe('点検時期の通知はオフです。')
  })
})
