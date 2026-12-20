'use client'

import { useContext } from 'react'
import type { AuthContextType } from '@/types/auth'
import { AuthContext } from '../contexts/AuthContext'

/**
 * 認証コンテキストを使用するカスタムフック
 */
export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext)

  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }

  return context
}
