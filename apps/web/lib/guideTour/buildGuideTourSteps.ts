import type { DriveStep } from 'driver.js'
import type { GuideTourStepId } from './guideTourProgress'
import {
  GUIDE_TOUR_TARGET,
  type GuideTourTarget,
  toGuideTourSelector,
} from './guideTourTargets'

/**
 * 画面幅による画面構成の違い
 *
 * - `mobile`: 〜639px。下部ナビがある
 * - `tablet`: 640〜1023px。アイコンだけのサイドバーがあり、ホームに「整備を記録」がない
 * - `desktop`: 1024px〜。サイドバーとホームの「整備を記録」がある
 */
export type GuideTourLayout = 'mobile' | 'tablet' | 'desktop'

/** driver.js のステップの `data` に入れる値 */
export type GuideTourStepData = {
  stepId: GuideTourStepId
}

type BuildGuideTourStepsOptions = {
  stepIds: readonly GuideTourStepId[]
  layout: GuideTourLayout
  activeBikeId: string | null
  navigate: (href: string) => void
}

/** 指し示す要素が描画されるまで待つ時間 */
export const GUIDE_TOUR_WAIT_FOR_ELEMENT_MS = 10_000

const toElement = (target: GuideTourTarget): string =>
  toGuideTourSelector(target)

const toData = (stepId: GuideTourStepId): GuideTourStepData => ({ stepId })

function buildRegisterBikeStep(): DriveStep {
  return {
    element: toElement(GUIDE_TOUR_TARGET.REGISTER_BIKE),
    waitForElement: GUIDE_TOUR_WAIT_FOR_ELEMENT_MS,
    disableActiveInteraction: false,
    data: toData('register-bike'),
    popover: {
      title: 'まずは愛車を登録',
      description:
        'バイクを登録すると、給油・ツーリング・整備を記録できるようになります。',
      instruction: '「バイクを登録」を押してください',
      showButtons: [],
    },
  }
}

function buildFuelStep(layout: GuideTourLayout): DriveStep {
  const isMobile = layout === 'mobile'
  return {
    element: toElement(
      isMobile
        ? GUIDE_TOUR_TARGET.RECORD_BUTTON_NAV
        : GUIDE_TOUR_TARGET.RECORD_BUTTON_SIDEBAR
    ),
    waitForElement: GUIDE_TOUR_WAIT_FOR_ELEMENT_MS,
    data: toData('fuel'),
    popover: {
      title: '給油は「記録」から',
      description:
        '給油したら、この「記録」ボタンから走行距離と給油量を記録します。満タン給油を2回記録すると燃費が出ます。',
      side: isMobile ? 'top' : 'right',
      align: isMobile ? 'center' : 'end',
    },
  }
}

function buildTouringStep(): DriveStep {
  return {
    element: toElement(GUIDE_TOUR_TARGET.START_TOURING),
    waitForElement: GUIDE_TOUR_WAIT_FOR_ELEMENT_MS,
    data: toData('touring'),
    popover: {
      title: 'ツーリングを記録',
      description:
        '走りに出るときに「ツーリングを開始」を押すと、帰るまでの走行距離や立ち寄ったスポットを記録できます。',
    },
  }
}

const MAINTENANCE_DESCRIPTION =
  '記録すると、次の点検の目安が分かるようになります。'

function buildMaintenanceSteps(
  layout: GuideTourLayout,
  activeBikeId: string | null,
  navigate: (href: string) => void
): DriveStep[] {
  if (layout === 'desktop') {
    return [
      {
        element: toElement(GUIDE_TOUR_TARGET.WRITE_MAINTENANCE),
        waitForElement: GUIDE_TOUR_WAIT_FOR_ELEMENT_MS,
        data: toData('maintenance'),
        popover: {
          title: '整備を記録',
          description: `オイル交換などの整備をしたら、ここから記録します。${MAINTENANCE_DESCRIPTION}`,
        },
      },
    ]
  }

  const myBikeStep: DriveStep = {
    element: toElement(
      layout === 'mobile'
        ? GUIDE_TOUR_TARGET.MY_BIKE_NAV
        : GUIDE_TOUR_TARGET.MY_BIKE_SIDEBAR
    ),
    waitForElement: GUIDE_TOUR_WAIT_FOR_ELEMENT_MS,
    data: toData('maintenance'),
    popover: {
      title: '整備は「愛車」から記録',
      description: 'オイル交換などの整備は、「愛車」のページから記録します。',
      side: layout === 'mobile' ? 'top' : 'right',
      align: layout === 'mobile' ? 'end' : 'start',
    },
  }

  if (activeBikeId === null) {
    return [myBikeStep]
  }

  const bikePath = `/app/my-bike/${activeBikeId}`
  const maintenancePath = `${bikePath}/maintenance-logs`

  return [
    {
      ...myBikeStep,
      popover: {
        ...myBikeStep.popover,
        onNextClick: (_element, _step, { driver }) => {
          navigate(bikePath)
          driver.moveNext()
        },
      },
    },
    {
      element: toElement(GUIDE_TOUR_TARGET.BIKE_MAINTENANCE_LINK),
      waitForElement: GUIDE_TOUR_WAIT_FOR_ELEMENT_MS,
      data: toData('maintenance'),
      popover: {
        title: '「メンテナンス」を開く',
        description: '整備の記録は「メンテナンス」にまとまっています。',
        onNextClick: (_element, _step, { driver }) => {
          navigate(maintenancePath)
          driver.moveNext()
        },
      },
    },
    {
      element: toElement(GUIDE_TOUR_TARGET.REGISTER_MAINTENANCE),
      waitForElement: GUIDE_TOUR_WAIT_FOR_ELEMENT_MS,
      data: toData('maintenance'),
      popover: {
        title: '整備を記録',
        description: `整備をしたら「メンテナンスを登録」から記録します。${MAINTENANCE_DESCRIPTION}`,
      },
    },
  ]
}

const getStepIdOf = (step: DriveStep): GuideTourStepId | undefined =>
  (step.data as GuideTourStepData | undefined)?.stepId

/**
 * 画面幅が変わって組み立て直したステップのうち、どこから案内を続けるかを決める
 *
 * @remarks
 * 表示中のステップと同じ要素を指すステップがあれば、そこから続ける。
 * なければ、ホームにいるときに限り、同じ機能の最初のステップから続ける。
 *
 * @param steps - 新しい画面幅で組み立て直したステップ
 * @param activeStep - 表示中のステップ
 * @param isOnHome - ホームを表示しているか
 * @returns 続けるステップの位置。続けられないときは null
 */
export function findGuideTourResumeIndex(
  steps: readonly DriveStep[],
  activeStep: DriveStep,
  isOnHome: boolean
): number | null {
  const sameElementIndex = steps.findIndex(
    (step) => step.element === activeStep.element
  )
  if (sameElementIndex !== -1) return sameElementIndex
  if (!isOnHome) return null

  const stepId = getStepIdOf(activeStep)
  const sameFeatureIndex = steps.findIndex(
    (step) => getStepIdOf(step) === stepId
  )
  return sameFeatureIndex === -1 ? null : sameFeatureIndex
}

/**
 * 使い方の案内のステップを driver.js の形に組み立てる
 *
 * @remarks
 * ページを移るステップでは、「次へ」で `navigate` を呼んでから次のステップへ進む。
 */
export function buildGuideTourSteps({
  stepIds,
  layout,
  activeBikeId,
  navigate,
}: BuildGuideTourStepsOptions): DriveStep[] {
  // biome-ignore lint/suspicious/useIterableCallbackReturn: switch は stepId を網羅している（tsc で確認する）
  return stepIds.flatMap((stepId): DriveStep[] => {
    switch (stepId) {
      case 'register-bike':
        return [buildRegisterBikeStep()]
      case 'fuel':
        return [buildFuelStep(layout)]
      case 'touring':
        return [buildTouringStep()]
      case 'maintenance':
        return buildMaintenanceSteps(layout, activeBikeId, navigate)
    }
  })
}
