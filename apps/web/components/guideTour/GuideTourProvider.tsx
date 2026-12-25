'use client'

import 'driver.js/dist/driver.css'
import {
  type DestroyReason,
  type Driver,
  type DriveStep,
  driver,
  type HookOpts,
  type PopoverDOM,
} from 'driver.js'
import { usePathname, useRouter } from 'next/navigation'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import useSWR, { mutate } from 'swr'
import type { ApiResponseGuideTour } from '@repo/shared-types'
import { getCurrentDate } from '@repo/shared-utils'
import { trackEvent } from '@/lib/analytics'
import { apiGet, apiPost } from '@/lib/api/client'
import {
  buildGuideTourSteps,
  findGuideTourResumeIndex,
  type GuideTourLayout,
  type GuideTourStepData,
} from '@/lib/guideTour/buildGuideTourSteps'
import {
  type GuideTourStepId,
  getGuideTourStepIds,
} from '@/lib/guideTour/guideTourProgress'
import { useGuideTourProgress } from '@/lib/guideTour/useGuideTourProgress'
import { useActiveBike } from '@/lib/hooks/useActiveBike'
import { useAuth } from '@/lib/hooks/useAuth'
import { useMediaQuery } from '@/lib/hooks/useMediaQuery'
import styles from './GuideTourProvider.module.css'

type GuideTourContextType = {
  /** ホームへ移り、使い方の案内を最初から流す */
  startReplay: () => void
  /** 案内を表示しているか。ほかの演出（バッジの獲得など）は、表示中は出さずに待つ */
  isTourActive: boolean
  /**
   * ほかの演出を表示している間、案内を始めずに待たせる
   *
   * @remarks
   * 先に出ている演出を優先する。案内の表示中に呼んでも、表示中の案内は閉じない。
   */
  setTourBlocked: (isBlocked: boolean) => void
}

const GuideTourContext = createContext<GuideTourContextType | undefined>(
  undefined
)

const HOME_PATH = '/app/home'
const GUIDE_TOUR_KEY = '/api/v1/user/guide-tour'
const ONGOING_TOURINGS_KEY = '/api/v1/user-bike/bikes/ongoing-tourings'
const SKIP_BUTTON_ATTRIBUTE = 'data-guide-tour-skip'

/** 表示中の案内の内容 */
type GuideTourPlan = {
  stepIds: readonly GuideTourStepId[]
  isReplay: boolean
}

/** 利用者が案内を閉じたときの理由 */
const USER_CLOSE_REASONS: readonly DestroyReason[] = [
  'close',
  'escape',
  'overlay',
]

function useGuideTourLayout(): GuideTourLayout {
  const isTabletOrWider = useMediaQuery('(min-width: 640px)')
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  if (isDesktop) return 'desktop'
  return isTabletOrWider ? 'tablet' : 'mobile'
}

function getStepId(step: DriveStep | undefined): string | undefined {
  return (step?.data as GuideTourStepData | undefined)?.stepId
}

/**
 * フッターに「スキップ」を置く
 *
 * @remarks
 * 押すと非表示の閉じるボタンを押したことにし、driver.js に閉じた理由を `close` として扱わせる。
 * 説明だけの最後のステップは「完了」で閉じるため置かない。
 */
function renderSkipButton(popover: PopoverDOM, { driver: tour }: HookOpts) {
  popover.footerButtons.querySelector(`[${SKIP_BUTTON_ATTRIBUTE}]`)?.remove()

  const isActionStep = Boolean(tour.getActiveStep()?.popover?.instruction)
  if (tour.isLastStep() && !isActionStep) return

  const skipButton = document.createElement('button')
  skipButton.type = 'button'
  skipButton.className = 'driver-popover-footer-btn'
  skipButton.textContent = 'スキップ'
  skipButton.setAttribute(SKIP_BUTTON_ATTRIBUTE, '')
  skipButton.addEventListener('click', () => popover.closeButton.click())

  popover.footerButtons.prepend(skipButton)
  popover.footerButtons.style.display = 'flex'
  popover.footer.style.display = 'flex'
}

/**
 * 使い方の案内（吹き出しツアー）を管理する
 *
 * @remarks
 * ログイン後のレイアウトに置き、ページをまたぐ案内の状態を保つ。
 * 案内を閉じた日時がまだなく、未使用の機能があるときにホームで案内を始める。
 * 案内の途中で画面幅の区分が変わったら、ステップを組み立て直して同じ箇所から続ける。
 */
export function GuideTourProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const { user } = useAuth()
  const { activeBikeId } = useActiveBike()
  const { progress, isReady: isProgressReady } = useGuideTourProgress()
  const layout = useGuideTourLayout()

  const { data: guideTour, error: guideTourError } = useSWR(
    user ? GUIDE_TOUR_KEY : null,
    async (url: typeof GUIDE_TOUR_KEY) => (await apiGet(url)).data
  )
  const { data: ongoingTourings, error: ongoingTouringsError } = useSWR(
    user ? ONGOING_TOURINGS_KEY : null,
    async (url: typeof ONGOING_TOURINGS_KEY) => (await apiGet(url)).data
  )

  const [isReplayRequested, setIsReplayRequested] = useState(false)
  const [isTourActive, setIsTourActive] = useState(false)
  const [isTourBlocked, setIsTourBlocked] = useState(false)
  /**
   * ほかの演出を表示しているか。演出側のエフェクトは同じコミットの案内の開始より
   * 先に走るため、state の反映を待たずに参照できるよう ref にも持つ
   */
  const isTourBlockedRef = useRef(false)
  const tourRef = useRef<Driver | null>(null)
  /** 表示中の案内の内容。画面幅が変わったときにステップを組み立て直すのに使う */
  const tourPlanRef = useRef<GuideTourPlan | null>(null)
  /** 最後に確認した画面幅の区分 */
  const layoutRef = useRef<GuideTourLayout>(layout)
  /** 案内が表示を想定しているページのパス。ほかのページへ移ったら案内を閉じる */
  const expectedPathRef = useRef<string>(HOME_PATH)
  /** この画面を開いている間に、利用者が案内を完了・スキップしたか、案内の途中で別のページへ移ったか */
  const isClosedInSessionRef = useRef(false)

  const dismissGuideTour = useCallback(async () => {
    const dismissedAt = getCurrentDate().toISOString()
    await mutate<ApiResponseGuideTour>(
      GUIDE_TOUR_KEY,
      (current) => ({ dismissedAt: current?.dismissedAt ?? dismissedAt }),
      { revalidate: false }
    )
    try {
      await apiPost('/api/v1/user/guide-tour/dismiss', {})
    } catch {
      // 保存に失敗しても、この画面を開いている間は案内を出さない
    }
  }, [])

  const navigate = useCallback(
    (href: string) => {
      expectedPathRef.current = href
      router.push(href)
    },
    [router]
  )

  /** 案内を作り、`startIndex` のステップから表示する */
  const driveTour = useCallback(
    (plan: GuideTourPlan, steps: DriveStep[], startIndex: number) => {
      const { isReplay } = plan
      const tour = driver({
        steps,
        showProgress: steps.length > 1,
        progressText: '{{current}} / {{total}}',
        showButtons: ['next', 'close'],
        nextBtnText: '次へ',
        doneBtnText: '完了',
        closeBtnLabel: '案内を閉じる',
        allowClose: true,
        allowKeyboardControl: true,
        overlayClickBehavior: 'none',
        overlayColor: 'oklch(from var(--color-background) 0.12 c h)',
        overlayOpacity: 0.8,
        stagePadding: 6,
        stageRadius: 8,
        popoverOffset: 16,
        disableActiveInteraction: true,
        popoverClass: styles.popover,
        onPopoverRender: renderSkipButton,
        onHighlighted: (_element, step) => {
          trackEvent('guide_tour_step_view', {
            step_id: getStepId(step),
            is_replay: isReplay,
          })
        },
        onDestroyed: (_element, step, { reason }) => {
          if (tourRef.current !== tour) return
          tourRef.current = null
          tourPlanRef.current = null
          setIsReplayRequested(false)
          setIsTourActive(false)

          if (reason === 'done') {
            isClosedInSessionRef.current = true
            trackEvent('guide_tour_complete', { is_replay: isReplay })
            if (!isReplay) void dismissGuideTour()
            return
          }
          if (reason && USER_CLOSE_REASONS.includes(reason)) {
            isClosedInSessionRef.current = true
            trackEvent('guide_tour_skip', {
              step_id: getStepId(step),
              is_replay: isReplay,
            })
            if (!isReplay) void dismissGuideTour()
          }
        },
      })

      tourRef.current = tour
      tourPlanRef.current = plan
      setIsTourActive(true)
      tour.drive(startIndex)
    },
    [dismissGuideTour]
  )

  const isTouringOngoing =
    ongoingTourings?.bikes.some((bike) => bike.ongoingTouring !== null) ?? true

  useEffect(() => {
    if (pathname !== HOME_PATH || tourRef.current) return
    if (isTourBlocked || isTourBlockedRef.current) return
    if (!isProgressReady || !guideTour || !ongoingTourings) return
    if (guideTourError || ongoingTouringsError || isTouringOngoing) return
    if (progress.hasBike && activeBikeId === null) return

    const isReplay = isReplayRequested
    if (
      !isReplay &&
      (guideTour.dismissedAt !== null || isClosedInSessionRef.current)
    ) {
      return
    }

    const stepIds = getGuideTourStepIds(
      progress,
      isReplay ? 'replay' : 'pending'
    )
    if (stepIds.length === 0) {
      setIsReplayRequested(false)
      return
    }

    const steps = buildGuideTourSteps({
      stepIds,
      layout,
      activeBikeId,
      navigate,
    })

    expectedPathRef.current = HOME_PATH
    trackEvent('guide_tour_start', {
      step_count: stepIds.length,
      is_replay: isReplay,
    })
    driveTour({ stepIds, isReplay }, steps, 0)
  }, [
    pathname,
    isProgressReady,
    guideTour,
    guideTourError,
    ongoingTourings,
    ongoingTouringsError,
    isTouringOngoing,
    progress,
    activeBikeId,
    isReplayRequested,
    isTourBlocked,
    layout,
    navigate,
    driveTour,
  ])

  useEffect(() => {
    if (layoutRef.current === layout) return
    layoutRef.current = layout

    const tour = tourRef.current
    const plan = tourPlanRef.current
    const activeStep = tour?.getActiveStep()
    if (!tour || !plan || !activeStep) return

    const steps = buildGuideTourSteps({
      stepIds: plan.stepIds,
      layout,
      activeBikeId,
      navigate,
    })
    const resumeIndex = findGuideTourResumeIndex(
      steps,
      activeStep,
      pathname === HOME_PATH
    )

    tour.destroy()
    if (resumeIndex === null) {
      isClosedInSessionRef.current = true
      return
    }
    driveTour(plan, steps, resumeIndex)
  }, [layout, activeBikeId, navigate, pathname, driveTour])

  useEffect(() => {
    const tour = tourRef.current
    if (!tour || pathname === expectedPathRef.current) return

    const isActionStep = Boolean(tour.getActiveStep()?.popover?.instruction)
    if (!isActionStep) isClosedInSessionRef.current = true
    tour.destroy()
  }, [pathname])

  useEffect(() => {
    return () => tourRef.current?.destroy()
  }, [])

  const startReplay = useCallback(() => {
    tourRef.current?.destroy()
    setIsReplayRequested(true)
    router.push(HOME_PATH)
  }, [router])

  const setTourBlocked = useCallback((isBlocked: boolean) => {
    isTourBlockedRef.current = isBlocked
    setIsTourBlocked(isBlocked)
  }, [])

  const value = useMemo(
    () => ({ startReplay, isTourActive, setTourBlocked }),
    [startReplay, isTourActive, setTourBlocked]
  )

  return (
    <GuideTourContext.Provider value={value}>
      {children}
    </GuideTourContext.Provider>
  )
}

/**
 * 使い方の案内を操作するフック
 *
 * @remarks
 * `GuideTourProvider`（`app/app/(protected)/layout.tsx` に配置）配下でのみ使用できる。
 */
export function useGuideTour(): GuideTourContextType {
  const context = useContext(GuideTourContext)
  if (context === undefined) {
    throw new Error('useGuideTour must be used within a GuideTourProvider')
  }
  return context
}
