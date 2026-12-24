import dynamic from 'next/dynamic'
import styles from './ParkingMap.module.css'

export type { ParkingMapArea, ParkingMapPin } from './ParkingMapInner'

/**
 * 駐車場・宿泊施設のピンを出す地図（SSR無効）
 */
const ParkingMap = dynamic(() => import('./ParkingMapInner'), {
  ssr: false,
  loading: () => <div className={styles.loading}>地図を読み込み中...</div>,
})

export default ParkingMap
