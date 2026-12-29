'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { calculateDistanceMeters } from '@repo/shared-domain'
import { PARKING_FITS, PARKING_SEARCH_RADIUS } from '@repo/shared-types'
import { Button } from '@repo/ui/button'
import { ErrorMessage } from '@repo/ui/errorMessage'
import { ParkingFitBadge } from '@/components/parking/ParkingFitBadge'
import { ParkingKindTabs } from '@/components/parking/ParkingKindTabs'
import ParkingMap, {
  type ParkingMapArea,
} from '@/components/parking/ParkingMap'
import mapStyles from '@/components/parking/ParkingMap.module.css'
import { ParkingPlaceListItem } from '@/components/parking/ParkingPlaceListItem'
import {
  FIT_LABELS,
  RESERVATION_NOTICES,
} from '@/components/parking/parkingLabels'
import { trackEvent } from '@/lib/analytics'
import { withAuth } from '@/lib/hoc/withAuth'
import { useActiveBike } from '@/lib/hooks/useActiveBike'
import { useGeolocation } from '@/lib/hooks/useGeolocation'
import { useParkingBike } from '@/lib/hooks/useParkingBike'
import { useParkingPlaceSearch } from '@/lib/hooks/useParkingPlaces'
import {
  getSavedParkingSearchState,
  INITIAL_PARKING_SEARCH_STATE,
  type ParkingFilters,
  type ParkingLocation,
  type ParkingSearchState,
  saveParkingSearchState,
} from '@/lib/parking/parkingSearchState'
import styles from './page.module.css'

const FILTERS: { key: keyof ParkingFilters; label: string }[] = [
  { key: 'fitOnly', label: '自分のバイクで置ける' },
  { key: 'noReservation', label: '予約制を除く' },
  { key: 'covered', label: '屋根あり' },
  { key: 'allDay', label: '24時間' },
  { key: 'groundLock', label: '地球ロックできる' },
]

/** 範囲を広げるボタンで選べる半径（メートル） */
const WIDER_RADIUSES = [10_000, PARKING_SEARCH_RADIUS.MAX] as const
/** 検索の中心から半径のこの割合より離れたら、再検索のボタンを出す */
const MOVED_RATIO = 0.2
/** 検索の半径よりこの倍率を超えて広く表示したら、広げたとみなす（地図の拡大率は2倍刻み） */
const ZOOMED_OUT_RATIO = 2.5

const toCoordinate = (location: ParkingLocation) => ({
  latitude: location.lat,
  longitude: location.lng,
})

const toKilometers = (meters: number) =>
  Number((meters / 1000).toFixed(1)).toString()

/**
 * 近くの駐車場・宿泊施設をさがす画面
 *
 * @remarks
 * 位置情報を使えないときは、地図で選んだ場所のまわりを検索できる。
 * 検索の位置はURLに載せない（計測に送られるため）。
 */
function ParkingSearchPage() {
  const router = useRouter()
  const { activeBike } = useActiveBike()
  const { bike, isReady, hasBike } = useParkingBike()
  const { getCurrentPosition } = useGeolocation()

  const [state, setState] = useState<ParkingSearchState>(
    () => getSavedParkingSearchState() ?? INITIAL_PARKING_SEARCH_STATE
  )
  const [focus, setFocus] = useState(state.origin)
  const [area, setArea] = useState<ParkingMapArea | null>(null)
  const [currentLocation, setCurrentLocation] =
    useState<ParkingLocation | null>(null)
  const [locationStatus, setLocationStatus] = useState<
    'loading' | 'ready' | 'unavailable'
  >(state.origin ? 'ready' : 'loading')

  const { data, error, isLoading, isValidating } = useParkingPlaceSearch(
    state,
    bike?.myUserBikeId ?? null,
    isReady
  )

  useEffect(() => {
    saveParkingSearchState(state)
  }, [state])

  /** 地図を動かして、その場所を検索する */
  const moveAndSearch = (center: ParkingLocation, radius: number) => {
    const origin = { center, radius }
    setState((prev) => ({ ...prev, origin }))
    setFocus(origin)
  }

  const locate = async () => {
    setLocationStatus('loading')
    const { position } = await getCurrentPosition()
    if (!position) {
      setLocationStatus('unavailable')
      return
    }
    const location = { lat: position.latitude, lng: position.longitude }
    setCurrentLocation(location)
    setLocationStatus('ready')
    moveAndSearch(location, PARKING_SEARCH_RADIUS.DEFAULT)
  }

  const hasLocatedRef = useRef(state.origin !== null)
  // biome-ignore lint/correctness/useExhaustiveDependencies: 現在地の取得は画面を開いたときの1回だけ
  useEffect(() => {
    if (hasLocatedRef.current) return
    hasLocatedRef.current = true
    void locate()
  }, [])

  const { origin, filters, kind, view } = state
  // 位置は丸めて送っているため、距離は手元の正確な中心から計算し直す
  const places = (origin && data ? data.places : [])
    .map((place) => ({
      ...place,
      distanceMeters: origin
        ? calculateDistanceMeters(toCoordinate(origin.center), place)
        : place.distanceMeters,
    }))
    .sort((a, b) => a.distanceMeters - b.distanceMeters)

  const trackedDataRef = useRef<typeof data>(undefined)
  useEffect(() => {
    if (!data || isValidating || trackedDataRef.current === data) return
    trackedDataRef.current = data
    trackEvent('parking_search', {
      kind,
      result_count: data.places.length,
      has_bike: bike !== null,
    })
  }, [data, isValidating, kind, bike])

  const isMoved =
    area !== null &&
    origin !== null &&
    (calculateDistanceMeters(
      toCoordinate(origin.center),
      toCoordinate(area.center)
    ) >
      origin.radius * MOVED_RATIO ||
      (area.visibleRadius > origin.radius * ZOOMED_OUT_RATIO &&
        origin.radius < PARKING_SEARCH_RADIUS.MAX))

  const handleSearchArea = () => {
    if (!area) return
    const isZoomedOut =
      area.visibleRadius > PARKING_SEARCH_RADIUS.DEFAULT * ZOOMED_OUT_RATIO
    const radius = isZoomedOut
      ? Math.min(
          PARKING_SEARCH_RADIUS.MAX,
          Math.round(area.visibleRadius / 1000) * 1000
        )
      : PARKING_SEARCH_RADIUS.DEFAULT
    setLocationStatus('ready')
    if (area.visibleRadius > PARKING_SEARCH_RADIUS.MAX * ZOOMED_OUT_RATIO) {
      // 広すぎる表示のまま検索すると結果が小さな点に固まるため、検索した範囲まで寄せる
      moveAndSearch(area.center, radius)
      return
    }
    setState((prev) => ({ ...prev, origin: { center: area.center, radius } }))
  }

  const toggleFilter = (key: keyof ParkingFilters) =>
    setState((prev) => ({
      ...prev,
      filters: { ...prev.filters, [key]: !prev.filters[key] },
    }))

  const handleRegister = () => router.push('/app/parking/new')

  const widerRadius = origin
    ? WIDER_RADIUSES.find((radius) => radius > origin.radius)
    : undefined
  const isFiltering =
    filters.covered ||
    filters.allDay ||
    filters.groundLock ||
    filters.noReservation ||
    (data?.excludedNotFitCount ?? 0) > 0
  const isEmpty =
    origin !== null && data !== undefined && !isValidating && !places.length

  const countText =
    locationStatus === 'loading'
      ? '現在地を確認しています…'
      : !origin
        ? 'まだ検索していません'
        : isLoading || !data
          ? '検索しています…'
          : `${places.length}件・近い順（半径${toKilometers(origin.radius)}km）`

  const emptyActions = (
    <div className={styles.emptyActions}>
      {origin && widerRadius && (
        <Button
          fullWidth
          onClick={() => moveAndSearch(origin.center, widerRadius)}
        >
          範囲を{toKilometers(widerRadius)}kmに広げる
        </Button>
      )}
      {isFiltering && (
        <Button
          variant="cloud"
          fullWidth
          onClick={() =>
            setState((prev) => ({
              ...prev,
              filters: {
                fitOnly: false,
                covered: false,
                allDay: false,
                groundLock: false,
                noReservation: false,
              },
            }))
          }
        >
          絞り込みを外す
        </Button>
      )}
      <Button variant="primary" outline fullWidth onClick={handleRegister}>
        この場所を登録する
      </Button>
    </div>
  )

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>近くの駐車場</h1>

      <div className={styles.controls}>
        <div className={styles.controlRow}>
          <ParkingKindTabs
            value={kind}
            onChange={(next) => setState((prev) => ({ ...prev, kind: next }))}
          />
          <Button
            type="button"
            variant="cloud"
            onClick={() =>
              setState((prev) => ({
                ...prev,
                view: prev.view === 'map' ? 'list' : 'map',
              }))
            }
          >
            {view === 'map' ? '一覧で見る' : '地図で見る'}
          </Button>
        </div>

        <div className={styles.filters} role="group" aria-label="絞り込み">
          {FILTERS.filter(({ key }) => key !== 'fitOnly' || bike).map(
            ({ key, label }) => (
              <Button
                key={key}
                type="button"
                variant="quiet"
                size="sm"
                pill
                className={styles.filter}
                aria-pressed={filters[key]}
                onClick={() => toggleFilter(key)}
              >
                {label}
              </Button>
            )
          )}
        </div>

        {isReady && (
          <p className={styles.note}>
            {bike ? (
              `${bike.name}（${bike.displacement}cc）で置けるかを判定しています`
            ) : hasBike ? (
              <>
                愛車の排気量が未登録のため、置けるかどうかは判定していません。
                <Link
                  href={`/app/my-bike/${activeBike?.myUserBikeId}/edit`}
                  className={styles.link}
                >
                  排気量を登録する
                </Link>
              </>
            ) : (
              <>
                愛車が未登録のため、置けるかどうかは判定していません。
                <Link href="/app/bike/register" className={styles.link}>
                  バイクを登録する
                </Link>
              </>
            )}
          </p>
        )}

        <p className={styles.count} role="status">
          <span>{countText}</span>
          {data !== undefined && origin && data.excludedNotFitCount > 0 && (
            <span>置けない{data.excludedNotFitCount}件を非表示</span>
          )}
        </p>
        {error && <ErrorMessage>{error.message}</ErrorMessage>}
      </div>

      {view === 'map' ? (
        <>
          <div className={styles.mapArea} data-testid="parking-map">
            <ParkingMap
              focus={focus}
              pins={places.map((place) => ({
                id: place.placeId,
                name: place.name,
                label: [
                  place.name,
                  place.fit && FIT_LABELS[place.fit],
                  place.reservation === 'REQUIRED' &&
                    RESERVATION_NOTICES.REQUIRED.label,
                ]
                  .filter(Boolean)
                  .join('、'),
                location: { lat: place.latitude, lng: place.longitude },
                variant: place.fit ?? 'NONE',
                isReservationRequired: place.reservation === 'REQUIRED',
              }))}
              currentLocation={currentLocation}
              onPinClick={(id) => router.push(`/app/parking/${id}`)}
              onAreaChange={setArea}
            />
            {locationStatus === 'unavailable' && (
              <div className={styles.notice} role="alert">
                <strong>現在地を取得できませんでした</strong>
                <span>地図を動かして、探したい場所を中央にしてください。</span>
              </div>
            )}
            {(isMoved || (locationStatus === 'unavailable' && area)) && (
              <Button className={styles.searchArea} onClick={handleSearchArea}>
                {locationStatus === 'unavailable'
                  ? 'このあたりで探す'
                  : 'このあたりで再検索'}
              </Button>
            )}
          </div>
          <div className={styles.mapFooter}>
            <ul className={styles.legend} aria-label="ピンの凡例">
              {bike &&
                PARKING_FITS.map((fit) => (
                  <li key={fit}>
                    <ParkingFitBadge fit={fit} />
                  </li>
                ))}
              <li className={styles.reservationLegend}>
                <span className={mapStyles.reservationMark} aria-hidden="true">
                  予
                </span>
                {RESERVATION_NOTICES.REQUIRED.label}
              </li>
            </ul>
            <Button
              type="button"
              variant="quiet"
              size="sm"
              onClick={() => void locate()}
              disabled={locationStatus === 'loading'}
            >
              現在地に戻る
            </Button>
          </div>
          {isEmpty && (
            <div className={styles.empty}>
              <h2 className={styles.emptyTitle}>条件に合う場所がありません</h2>
              {emptyActions}
            </div>
          )}
        </>
      ) : isEmpty ? (
        <div className={styles.empty}>
          <h2 className={styles.emptyTitle}>条件に合う場所がありません</h2>
          <p className={styles.note}>
            範囲を広げるか、知っている場所を登録してください。
          </p>
          {emptyActions}
        </div>
      ) : (
        <ul className={styles.list} data-testid="parking-list">
          {places.map((place) => (
            <li key={place.placeId}>
              <ParkingPlaceListItem place={place} />
            </li>
          ))}
        </ul>
      )}

      {!isEmpty && (
        <Button
          type="button"
          variant="quiet"
          fullWidth
          className={styles.register}
          onClick={handleRegister}
        >
          載っていない場所を登録する
        </Button>
      )}
    </div>
  )
}

export default withAuth(ParkingSearchPage)
