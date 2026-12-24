import { SquareParking } from 'lucide-react'
import Link from 'next/link'
import styles from './NearbyParkingLink.module.css'

/**
 * 駐車場さがしへの入口
 */
export function NearbyParkingLink({ label }: { label: string }) {
  return (
    <Link href="/app/parking" className={styles.link}>
      <SquareParking size={20} aria-hidden="true" />
      {label}
    </Link>
  )
}
