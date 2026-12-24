'use client'

import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { ApiV1Error, calculateDistanceMeters } from '@repo/shared-domain'
import type { ApiResponseParkingPlaceDetail } from '@repo/shared-types'
import { Button } from '@repo/ui/button'
import { toast } from '@repo/ui/sonner'
import { ParkingConditionList } from '@/components/parking/ParkingConditionList'
import { ParkingFitBadge } from '@/components/parking/ParkingFitBadge'
import { ParkingFlagModal } from '@/components/parking/ParkingFlagModal'
import { ParkingGuestModal } from '@/components/parking/ParkingGuestModal'
import ParkingMap from '@/components/parking/ParkingMap'
import { ParkingReportList } from '@/components/parking/ParkingReportList'
import { ParkingReportModal } from '@/components/parking/ParkingReportModal'
import { ParkingReportSummary } from '@/components/parking/ParkingReportSummary'
import {
  formatDistance,
  formatFitReason,
  KIND_LABELS,
  LODGING_LOCATION_LABELS,
} from '@/components/parking/parkingLabels'
import { trackEvent } from '@/lib/analytics'
import { withAuth } from '@/lib/hoc/withAuth'
import { useAuth } from '@/lib/hooks/useAuth'
import { useParkingBike } from '@/lib/hooks/useParkingBike'
import {
  deleteParkingReport,
  useParkingPlace,
} from '@/lib/hooks/useParkingPlaces'
import { getSavedParkingSearchState } from '@/lib/parking/parkingSearchState'
import { buildGoogleMapsDestinationUrl } from '@/lib/utils/googleMaps'
import styles from './page.module.css'

/** 詳細の小さな地図に収める範囲（メートル） */
const DETAIL_MAP_RADIUS = 250

type OpenModal = 'report' | 'flag' | 'guest' | null

function PlaceMap({ place }: { place: ApiResponseParkingPlaceDetail }) {
  const { latitude: lat, longitude: lng } = place
  // 参照が変わると地図が動くため、最初の1回だけ作る
  const [focus] = useState({ center: { lat, lng }, radius: DETAIL_MAP_RADIUS })
  return (
    <div className={styles.map}>
      <ParkingMap
        focus={focus}
        pins={[
          {
            id: place.placeId,
            name: place.name,
            label: `${place.name}の位置`,
            location: { lat, lng },
            variant: place.fit ?? 'NONE',
          },
        ]}
        isStatic
      />
    </div>
  )
}

/**
 * 駐車場・宿泊施設の詳細
 */
function ParkingPlacePage() {
  const { id: placeId } = useParams<{ id: string }>()
  const router = useRouter()
  const shouldOpenReport = useSearchParams().get('report') === 'new'
  const { isGuest } = useAuth()
  const { bike, isReady } = useParkingBike()
  const {
    data: place,
    error,
    isLoading,
  } = useParkingPlace(placeId, bike?.myUserBikeId ?? null, isReady)
  const [openModal, setOpenModal] = useState<OpenModal>(
    shouldOpenReport ? 'report' : null
  )
  const [deletingReportId, setDeletingReportId] = useState<string | null>(null)

  const closeModal = () => {
    setOpenModal(null)
    if (shouldOpenReport) router.replace(`/app/parking/${placeId}`)
  }

  const handleDeleteReport = async (reportId: string) => {
    if (!window.confirm('この報告を削除しますか？')) return
    setDeletingReportId(reportId)
    try {
      await deleteParkingReport(placeId, reportId)
      toast.success('報告を削除しました')
    } catch (err) {
      toast.error(
        err instanceof ApiV1Error ? err.message : '報告の削除に失敗しました'
      )
    } finally {
      setDeletingReportId(null)
    }
  }

  const backButton = (
    <Button variant="cloud" onClick={() => router.push('/app/parking')}>
      ← 検索に戻る
    </Button>
  )

  if (!place) {
    return (
      <div className={styles.page}>
        <div>{backButton}</div>
        {error ? (
          <p className={styles.error} role="alert">
            {error instanceof ApiV1Error
              ? error.message
              : '場所の取得に失敗しました'}
          </p>
        ) : (
          <p className={styles.muted}>
            {isLoading || !isReady ? '読み込み中...' : ''}
          </p>
        )}
      </div>
    )
  }

  const origin = getSavedParkingSearchState()?.origin
  const distance = origin
    ? calculateDistanceMeters(
        { latitude: origin.center.lat, longitude: origin.center.lng },
        place
      )
    : null

  return (
    <div className={styles.page}>
      {openModal === 'guest' && <ParkingGuestModal onClose={closeModal} />}
      {openModal === 'report' && (
        <ParkingReportModal
          placeId={placeId}
          placeName={place.name}
          onClose={closeModal}
        />
      )}
      {openModal === 'flag' && (
        <ParkingFlagModal placeId={placeId} onClose={closeModal} />
      )}

      <div>{backButton}</div>
      <PlaceMap key={place.placeId} place={place} />

      <header className={styles.header}>
        <p className={styles.kind}>
          {KIND_LABELS[place.kind]}
          {distance !== null && (
            <span>検索した地点から{formatDistance(distance)}</span>
          )}
        </p>
        <h1 className={styles.title}>{place.name}</h1>
        {place.address && <p className={styles.address}>{place.address}</p>}
      </header>

      {place.fit && place.fitReason ? (
        <div data-testid="parking-fit">
          <ParkingFitBadge
            fit={place.fit}
            description={formatFitReason(
              place.fitReason,
              place.summary.reporterCount > 0
            )}
          />
        </div>
      ) : (
        <p className={styles.muted}>
          愛車と排気量を登録すると、置けるかどうかを判定します。
        </p>
      )}

      {place.kind === 'LODGING' && (
        <dl className={styles.lodging}>
          <div>
            <dt>駐車場所</dt>
            <dd>
              {place.lodgingParkingLocation
                ? LODGING_LOCATION_LABELS[place.lodgingParkingLocation]
                : '情報なし'}
            </dd>
          </div>
          <div>
            <dt>駐車の予約</dt>
            <dd>
              {place.isReservationRequired === null
                ? '情報なし'
                : place.isReservationRequired
                  ? '必要'
                  : '不要'}
            </dd>
          </div>
        </dl>
      )}

      <ParkingReportSummary summary={place.summary} />

      <section>
        <h2 className={styles.heading}>駐車の条件</h2>
        <ParkingConditionList place={place} />
      </section>

      <section data-testid="parking-reports">
        <h2 className={styles.heading}>最近の報告</h2>
        <ParkingReportList
          reports={place.reports}
          deletingReportId={deletingReportId}
          onDelete={handleDeleteReport}
        />
      </section>

      <div>
        <Button
          type="button"
          variant="quiet"
          size="sm"
          disabled={place.isFlaggedByMe}
          onClick={() => setOpenModal(isGuest ? 'guest' : 'flag')}
        >
          {place.isFlaggedByMe ? '問題を報告済みです' : '問題を報告'}
        </Button>
      </div>

      <div className={styles.actions}>
        <a
          href={buildGoogleMapsDestinationUrl({
            lat: place.latitude,
            lng: place.longitude,
          })}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.routeLink}
          onClick={() => trackEvent('parking_route_open', { kind: place.kind })}
        >
          Google マップで経路を見る
        </a>
        <Button
          type="button"
          size="lg"
          onClick={() => setOpenModal(isGuest ? 'guest' : 'report')}
        >
          報告する
        </Button>
      </div>
    </div>
  )
}

export default withAuth(ParkingPlacePage)
