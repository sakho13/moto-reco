import type { Metadata } from 'next'
import { ParkingGuestGate } from '@/components/parking/ParkingGuestGate'
import { createScreenTitle } from '@/lib/screenTitle'

export const metadata: Metadata = {
  title: createScreenTitle('近くの駐車場'),
}

type Props = {
  children: React.ReactNode
}

export default function Layout({ children }: Props) {
  return <ParkingGuestGate>{children}</ParkingGuestGate>
}
