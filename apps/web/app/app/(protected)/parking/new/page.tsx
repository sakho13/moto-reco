'use client'

import { useRouter } from 'next/navigation'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { ApiV1Error } from '@repo/shared-domain'
import {
  LODGING_PARKING_LOCATIONS,
  type LodgingParkingLocation,
  PARKING_PLACE_ADDRESS_MAX,
  PARKING_PLACE_CAPACITY_MAX,
  PARKING_PLACE_FEE_NOTE_MAX,
  PARKING_PLACE_NAME_MAX,
  type ParkingPlaceDuplicateDetails,
} from '@repo/shared-types'
import { Button } from '@repo/ui/button'
import { ErrorMessage } from '@repo/ui/errorMessage'
import { FormField } from '@repo/ui/formField'
import { Input } from '@repo/ui/input'
import { toast } from '@repo/ui/sonner'
import LocationPickerMap from '@/components/map/LocationPickerMap'
import { ParkingDuplicateModal } from '@/components/parking/ParkingDuplicateModal'
import { ParkingGuestModal } from '@/components/parking/ParkingGuestModal'
import { ParkingKindTabs } from '@/components/parking/ParkingKindTabs'
import { ParkingOptionChips } from '@/components/parking/ParkingOptionChips'
import { LODGING_LOCATION_LABELS } from '@/components/parking/parkingLabels'
import { trackEvent } from '@/lib/analytics'
import { withAuth } from '@/lib/hoc/withAuth'
import { useAuth } from '@/lib/hooks/useAuth'
import { useGeolocation } from '@/lib/hooks/useGeolocation'
import { createParkingPlace } from '@/lib/hooks/useParkingPlaces'
import {
  getSavedParkingSearchState,
  type ParkingLocation,
} from '@/lib/parking/parkingSearchState'
import styles from './page.module.css'

const ALL_DAY_OPTIONS = [
  { value: true, label: 'できる' },
  { value: false, label: 'できない' },
]
const RESERVATION_OPTIONS = [
  { value: true, label: '必要' },
  { value: false, label: '不要' },
]
const LODGING_LOCATION_OPTIONS = LODGING_PARKING_LOCATIONS.map((value) => ({
  value,
  label: LODGING_LOCATION_LABELS[value],
}))

const toSelected = <T,>(value: T | null): T[] => (value === null ? [] : [value])

/**
 * 駐車場・宿泊施設の登録
 */
function NewParkingPlacePage() {
  const router = useRouter()
  const { isGuest } = useAuth()
  const { getCurrentPosition } = useGeolocation()

  const [savedSearch] = useState(getSavedParkingSearchState)
  const [kind, setKind] = useState(savedSearch?.kind ?? 'PARKING')
  const [name, setName] = useState('')
  const [location, setLocation] = useState<ParkingLocation | null>(
    savedSearch?.origin?.center ?? null
  )
  const [isLocating, setIsLocating] = useState(false)
  const [address, setAddress] = useState('')
  const [isAllDay, setIsAllDay] = useState<boolean | null>(null)
  const [feeNote, setFeeNote] = useState('')
  const [capacity, setCapacity] = useState('')
  const [lodgingLocation, setLodgingLocation] =
    useState<LodgingParkingLocation | null>(null)
  const [isReservationRequired, setIsReservationRequired] = useState<
    boolean | null
  >(null)
  const [shouldReport, setShouldReport] = useState(false)
  const [candidates, setCandidates] = useState<
    ParkingPlaceDuplicateDetails['candidates']
  >([])
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const setCurrentLocation = async () => {
    setIsLocating(true)
    const { position } = await getCurrentPosition()
    setIsLocating(false)
    if (!position) {
      toast.error('現在地を取得できませんでした。地図を押して選んでください')
      return
    }
    setLocation({ lat: position.latitude, lng: position.longitude })
  }

  const hasLocatedRef = useRef(location !== null)
  // biome-ignore lint/correctness/useExhaustiveDependencies: 現在地の取得は画面を開いたときの1回だけ
  useEffect(() => {
    if (hasLocatedRef.current || isGuest) return
    hasLocatedRef.current = true
    void setCurrentLocation()
  }, [])

  const register = async (force: boolean) => {
    setError('')
    if (!name.trim()) {
      setError('名前を入力してください')
      return
    }
    if (!location) {
      setError('地図を押して位置を選んでください')
      return
    }

    const isLodging = kind === 'LODGING'
    setIsSubmitting(true)
    try {
      const placeId = await createParkingPlace({
        kind,
        name,
        latitude: location.lat,
        longitude: location.lng,
        address,
        isAllDay,
        feeNote,
        capacity: capacity === '' ? null : Number(capacity),
        lodgingParkingLocation: isLodging ? lodgingLocation : null,
        isReservationRequired: isLodging ? isReservationRequired : null,
        force,
      })
      trackEvent('parking_place_create', { kind, is_forced: force })
      toast.success('場所を登録しました')
      router.replace(
        `/app/parking/${placeId}${shouldReport ? '?report=new' : ''}`
      )
    } catch (err) {
      setIsSubmitting(false)
      if (err instanceof ApiV1Error && err.errorCode === 'CONFLICT') {
        const details = err.toErrorResponse()
          .details as ParkingPlaceDuplicateDetails
        setCandidates(details.candidates)
        return
      }
      trackEvent('parking_error', {
        operation: 'create',
        ...(err instanceof ApiV1Error ? { error_code: err.errorCode } : {}),
      })
      setCandidates([])
      setError(err instanceof ApiV1Error ? err.message : '登録に失敗しました')
    }
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    void register(false)
  }

  if (isGuest) {
    return <ParkingGuestModal onClose={() => router.replace('/app/parking')} />
  }

  return (
    <div className={styles.page}>
      {candidates.length > 0 && (
        <ParkingDuplicateModal
          candidates={candidates}
          isSubmitting={isSubmitting}
          onForceCreate={() => void register(true)}
          onClose={() => setCandidates([])}
        />
      )}

      <div>
        <Button variant="cloud" onClick={() => router.push('/app/parking')}>
          ← 検索に戻る
        </Button>
      </div>
      <h1 className={styles.title}>場所を登録</h1>
      <p className={styles.note}>
        登録した場所は、MotoReco
        を使っているほかの人にも表示されます。登録した人の名前は出ません。
      </p>

      <form onSubmit={handleSubmit} className={styles.form} noValidate>
        <ParkingKindTabs value={kind} onChange={setKind} />

        <FormField label="名前" htmlFor="parkingName" required>
          <Input
            id="parkingName"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={PARKING_PLACE_NAME_MAX}
            placeholder={
              kind === 'PARKING' ? '例: 駅前二輪駐車場' : '例: ホテルみなみ'
            }
            disabled={isSubmitting}
          />
        </FormField>

        <div>
          <div className={styles.locationHead}>
            <span>位置</span>
            <Button
              type="button"
              variant="quiet"
              size="sm"
              onClick={() => void setCurrentLocation()}
              loading={isLocating}
              disabled={isSubmitting}
            >
              現在地を使用
            </Button>
          </div>
          <div className={styles.map} data-testid="parking-location">
            <LocationPickerMap
              initialLocation={location ?? undefined}
              onLocationChange={(lat, lng) => setLocation({ lat, lng })}
              containerClassName={styles.mapInner}
            />
          </div>
          <p className={styles.note}>
            {location
              ? '地図を押すと位置を選び直せます。入口に合わせてください。'
              : '地図を押して位置を選んでください。'}
          </p>
        </div>

        <FormField label="住所（任意）" htmlFor="parkingAddress">
          <Input
            id="parkingAddress"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            maxLength={PARKING_PLACE_ADDRESS_MAX}
            disabled={isSubmitting}
          />
        </FormField>

        <ParkingOptionChips
          label="24時間出し入れできるか（任意）"
          options={ALL_DAY_OPTIONS}
          selected={toSelected(isAllDay)}
          onToggle={(value) =>
            setIsAllDay((prev) => (prev === value ? null : value))
          }
          disabled={isSubmitting}
        />

        {kind === 'LODGING' && (
          <>
            <ParkingOptionChips
              label="駐車場所（任意）"
              options={LODGING_LOCATION_OPTIONS}
              selected={toSelected(lodgingLocation)}
              onToggle={(value) =>
                setLodgingLocation((prev) => (prev === value ? null : value))
              }
              disabled={isSubmitting}
            />
            <ParkingOptionChips
              label="駐車の予約（任意）"
              options={RESERVATION_OPTIONS}
              selected={toSelected(isReservationRequired)}
              onToggle={(value) =>
                setIsReservationRequired((prev) =>
                  prev === value ? null : value
                )
              }
              disabled={isSubmitting}
            />
          </>
        )}

        <div className={styles.columns}>
          <FormField label="料金（任意）" htmlFor="parkingFeeNote">
            <Input
              id="parkingFeeNote"
              value={feeNote}
              onChange={(e) => setFeeNote(e.target.value)}
              maxLength={PARKING_PLACE_FEE_NOTE_MAX}
              placeholder="例: 1時間100円"
              disabled={isSubmitting}
            />
          </FormField>
          <FormField label="台数（任意）" htmlFor="parkingCapacity">
            <Input
              id="parkingCapacity"
              type="number"
              inputMode="numeric"
              min="1"
              max={PARKING_PLACE_CAPACITY_MAX}
              step="1"
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              disabled={isSubmitting}
            />
          </FormField>
        </div>

        <label className={styles.checkbox}>
          <input
            type="checkbox"
            checked={shouldReport}
            onChange={(e) => setShouldReport(e.target.checked)}
            disabled={isSubmitting}
          />
          最初の報告も一緒に送る
        </label>
        {shouldReport && (
          <p className={styles.note}>登録のあとに、報告の入力欄を開きます。</p>
        )}

        {error && <ErrorMessage>{error}</ErrorMessage>}

        <Button type="submit" size="lg" fullWidth loading={isSubmitting}>
          登録する
        </Button>
      </form>
    </div>
  )
}

export default withAuth(NewParkingPlacePage)
