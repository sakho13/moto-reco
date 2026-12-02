import type { Driver, DriveStep, HookOpts } from 'driver.js'
import { describe, expect, test, vi } from 'vitest'
import { buildGuideTourSteps } from '@/lib/guideTour/buildGuideTourSteps'

const elementsOf = (steps: DriveStep[]) => steps.map((step) => step.element)

const stepIdsOf = (steps: DriveStep[]) =>
  steps.map((step) => (step.data as { stepId: string }).stepId)

const createHookOpts = (driver: Pick<Driver, 'moveNext'>): HookOpts =>
  ({ driver }) as unknown as HookOpts

describe('buildGuideTourSteps', () => {
  test('バイク登録のステップは、操作を待つステップにする', () => {
    const steps = buildGuideTourSteps({
      stepIds: ['register-bike'],
      layout: 'mobile',
      activeBikeId: null,
      navigate: vi.fn(),
    })

    expect(elementsOf(steps)).toEqual(['[data-guide-tour="register-bike"]'])
    expect(steps[0]?.popover?.instruction).toBeTruthy()
    expect(steps[0]?.popover?.showButtons).toEqual([])
  })

  test('PC幅は、サイドバーの記録ボタンとホームの整備の記入を指す', () => {
    const steps = buildGuideTourSteps({
      stepIds: ['fuel', 'touring', 'maintenance'],
      layout: 'desktop',
      activeBikeId: 'bike-1',
      navigate: vi.fn(),
    })

    expect(elementsOf(steps)).toEqual([
      '[data-guide-tour="record-button-sidebar"]',
      '[data-guide-tour="start-touring"]',
      '[data-guide-tour="write-maintenance"]',
    ])
    expect(stepIdsOf(steps)).toEqual(['fuel', 'touring', 'maintenance'])
  })

  test('モバイル幅は、下部ナビから整備記録ページまでページをまたいで指す', () => {
    const steps = buildGuideTourSteps({
      stepIds: ['fuel', 'maintenance'],
      layout: 'mobile',
      activeBikeId: 'bike-1',
      navigate: vi.fn(),
    })

    expect(elementsOf(steps)).toEqual([
      '[data-guide-tour="record-button-nav"]',
      '[data-guide-tour="my-bike-nav"]',
      '[data-guide-tour="bike-maintenance-link"]',
      '[data-guide-tour="register-maintenance"]',
    ])
    expect(stepIdsOf(steps)).toEqual([
      'fuel',
      'maintenance',
      'maintenance',
      'maintenance',
    ])
  })

  test('タブレット幅は、サイドバーの「愛車」から整備記録ページへ案内する', () => {
    const steps = buildGuideTourSteps({
      stepIds: ['maintenance'],
      layout: 'tablet',
      activeBikeId: 'bike-1',
      navigate: vi.fn(),
    })

    expect(elementsOf(steps)[0]).toBe('[data-guide-tour="my-bike-sidebar"]')
  })

  test('「次へ」を押すと、次のページへ移ってから次のステップへ進む', () => {
    const navigate = vi.fn()
    const moveNext = vi.fn()
    const steps = buildGuideTourSteps({
      stepIds: ['maintenance'],
      layout: 'mobile',
      activeBikeId: 'bike-1',
      navigate,
    })

    const hookOpts = createHookOpts({ moveNext })
    steps[0]?.popover?.onNextClick?.(undefined, steps[0], hookOpts)
    steps[1]?.popover?.onNextClick?.(undefined, steps[1], hookOpts)

    expect(navigate.mock.calls).toEqual([
      ['/app/my-bike/bike-1'],
      ['/app/my-bike/bike-1/maintenance-logs'],
    ])
    expect(moveNext).toHaveBeenCalledTimes(2)
  })

  test('アクティブ車両が決まっていないときは、ページを移らない', () => {
    const steps = buildGuideTourSteps({
      stepIds: ['maintenance'],
      layout: 'mobile',
      activeBikeId: null,
      navigate: vi.fn(),
    })

    expect(elementsOf(steps)).toEqual(['[data-guide-tour="my-bike-nav"]'])
    expect(steps[0]?.popover?.onNextClick).toBeUndefined()
  })
})
