'use client'

import type L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useRef, useState } from 'react'
import { calculateGeoBounds } from '@repo/shared-domain'
import type { ParkingLocation } from '@/lib/parking/parkingSearchState'
import styles from './ParkingMap.module.css'
import { FIT_ICON_PATHS, type ParkingPinVariant } from './parkingFitIcon'

export type ParkingMapPin = {
  id: string
  name: string
  /** 読み上げと、ピンにカーソルを合わせたときの表示に使う */
  label: string
  location: ParkingLocation
  variant: ParkingPinVariant
  /** 予約制の印を付けるか */
  isReservationRequired?: boolean
}

/** 地図に見えている範囲 */
export type ParkingMapArea = {
  center: ParkingLocation
  /** 中央から、上下左右のうち近いほうの端までの距離（メートル） */
  visibleRadius: number
}

type Props = {
  /** この範囲が収まるように表示する。参照が変わるたびに地図を動かす。null なら日本全体 */
  focus: { center: ParkingLocation; radius: number } | null
  pins: ParkingMapPin[]
  currentLocation?: ParkingLocation | null
  className?: string
  /** 操作できない小さな地図にする */
  isStatic?: boolean
  onPinClick?: (id: string) => void
  /** 地図を開いたときと、動き終わるたびに呼ばれる */
  onAreaChange?: (area: ParkingMapArea) => void
}

const JAPAN_CENTER: L.LatLngTuple = [36.0, 138.0]
const JAPAN_ZOOM = 5
const PIN_WIDTH = 34
const PIN_HEIGHT = 42
/** 名前をピンの下に常に出すのは、重なりにくいこの件数まで */
const MAX_LABELED_PINS = 8

const VARIANT_CLASS: Record<ParkingPinVariant, string> = {
  PARKED: styles.parked!,
  LIKELY: styles.likely!,
  NOT_FIT: styles.notFit!,
  UNKNOWN: styles.unknown!,
  NONE: styles.none!,
}

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg'

const createPath = (d: string, className: string): SVGPathElement => {
  const path = document.createElementNS(SVG_NAMESPACE, 'path')
  path.setAttribute('d', d)
  path.setAttribute('class', className)
  return path
}

/** 名前はユーザーが入力した文字列のため、HTMLとして解釈されないよう要素で組み立てる */
const buildPinElement = (
  pin: ParkingMapPin,
  isLabeled: boolean
): HTMLElement => {
  const element = document.createElement('span')
  element.className = `${styles.pin} ${VARIANT_CLASS[pin.variant]}`

  const svg = document.createElementNS(SVG_NAMESPACE, 'svg')
  svg.setAttribute('viewBox', `0 0 ${PIN_WIDTH} ${PIN_HEIGHT}`)
  svg.setAttribute('aria-hidden', 'true')
  svg.append(
    createPath(
      'M17 41C11 32 2 26 2 16a15 15 0 0 1 30 0c0 10-9 16-15 25Z',
      styles.pinBody!
    ),
    createPath(FIT_ICON_PATHS[pin.variant], styles.pinIcon!)
  )
  element.append(svg)

  if (pin.isReservationRequired) {
    const mark = document.createElement('span')
    mark.className = styles.pinReservation!
    mark.textContent = '予'
    element.append(mark)
  }

  if (isLabeled) {
    const name = document.createElement('span')
    name.className = styles.pinName!
    name.textContent = pin.name
    element.append(name)
  }
  return element
}

const readArea = (map: L.Map): ParkingMapArea => {
  const center = map.getCenter()
  const bounds = map.getBounds()
  return {
    center: { lat: center.lat, lng: center.lng },
    visibleRadius: Math.min(
      map.distance(center, [center.lat, bounds.getEast()]),
      map.distance(center, [bounds.getNorth(), center.lng])
    ),
  }
}

export default function ParkingMapInner({
  focus,
  pins,
  currentLocation = null,
  className,
  isStatic = false,
  onPinClick,
  onAreaChange,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [leaflet, setLeaflet] = useState<{ L: typeof L; map: L.Map } | null>(
    null
  )
  const onPinClickRef = useRef(onPinClick)
  onPinClickRef.current = onPinClick
  const onAreaChangeRef = useRef(onAreaChange)
  onAreaChangeRef.current = onAreaChange
  // 親の再描画で配列の参照だけが変わっても、ピンを作り直さない（フォーカスを失わせない）
  const pinsKey = JSON.stringify(pins)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    let isCancelled = false
    let map: L.Map | null = null
    const resizeObserver = new ResizeObserver(() => map?.invalidateSize())

    const initMap = async () => {
      const { default: L } = await import('leaflet')
      if (isCancelled) return

      map = L.map(container, {
        zoomControl: !isStatic,
        dragging: !isStatic,
        touchZoom: !isStatic,
        doubleClickZoom: !isStatic,
        scrollWheelZoom: !isStatic,
        boxZoom: !isStatic,
        keyboard: !isStatic,
      })
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 18,
      }).addTo(map)
      map.setView(JAPAN_CENTER, JAPAN_ZOOM)
      resizeObserver.observe(container)
      setLeaflet({ L, map })
    }
    initMap()

    return () => {
      isCancelled = true
      resizeObserver.disconnect()
      map?.remove()
      setLeaflet(null)
    }
  }, [isStatic])

  useEffect(() => {
    if (!leaflet) return
    const { map } = leaflet
    const handleMoveEnd = () => onAreaChangeRef.current?.(readArea(map))
    handleMoveEnd()
    map.on('moveend', handleMoveEnd)
    return () => {
      map.off('moveend', handleMoveEnd)
    }
  }, [leaflet])

  useEffect(() => {
    if (!leaflet || !focus) return
    const bounds = calculateGeoBounds(
      { latitude: focus.center.lat, longitude: focus.center.lng },
      focus.radius
    )
    leaflet.map.fitBounds(
      [
        [bounds.minLatitude, bounds.minLongitude],
        [bounds.maxLatitude, bounds.maxLongitude],
      ],
      { animate: false }
    )
  }, [leaflet, focus])

  useEffect(() => {
    if (!leaflet || !currentLocation) return
    const marker = leaflet.L.marker(
      [currentLocation.lat, currentLocation.lng],
      {
        icon: leaflet.L.divIcon({
          className: styles.currentLocation,
          iconSize: [20, 20],
        }),
        interactive: false,
        keyboard: false,
      }
    ).addTo(leaflet.map)
    marker.getElement()?.setAttribute('role', 'img')
    marker.getElement()?.setAttribute('aria-label', '現在地')
    return () => {
      marker.remove()
    }
  }, [leaflet, currentLocation])

  useEffect(() => {
    if (!leaflet) return
    const { L, map } = leaflet
    const currentPins: ParkingMapPin[] = JSON.parse(pinsKey)
    const isSelectable = !isStatic
    const layer = L.layerGroup().addTo(map)

    for (const pin of currentPins) {
      const marker = L.marker([pin.location.lat, pin.location.lng], {
        icon: L.divIcon({
          className: styles.pinHit,
          html: buildPinElement(
            pin,
            isSelectable && currentPins.length <= MAX_LABELED_PINS
          ),
          iconSize: [44, 48],
          iconAnchor: [22, 45],
        }),
        title: pin.label,
        interactive: isSelectable,
        keyboard: isSelectable,
      }).addTo(layer)

      const element = marker.getElement()
      element?.setAttribute('aria-label', pin.label)
      if (!isSelectable) {
        element?.setAttribute('role', 'img')
        continue
      }
      marker.on('click', () => onPinClickRef.current?.(pin.id))
      element?.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return
        event.preventDefault()
        onPinClickRef.current?.(pin.id)
      })
    }

    return () => {
      layer.remove()
    }
  }, [leaflet, pinsKey, isStatic])

  return (
    <div ref={containerRef} className={`${styles.map} ${className ?? ''}`} />
  )
}
