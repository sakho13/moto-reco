import type { ApiResponseMopedTestQuestionSet } from '@repo/shared-types'
import { loadMopedTestQuestions } from './csvLoader'

/**
 * Fisher-Yates アルゴリズムによる配列シャッフル
 */
function shuffle<T>(array: T[]): T[] {
  const arr = [...array]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = arr[i]
    arr[i] = arr[j] as T
    arr[j] = tmp as T
  }
  return arr
}

/**
 * 原付学科試験の練習問題セットを取得する。
 * 問題はリクエストごとにランダムな順番で返される。
 */
export function getMopedTestQuestionSet(): ApiResponseMopedTestQuestionSet {
  const QUESTION_COUNT = 46
  const questions = shuffle(loadMopedTestQuestions()).slice(0, QUESTION_COUNT)
  return {
    title: '原付学科試験 練習問題',
    version: '2026-12-30',
    questionCount: questions.length,
    passScore: 42, // 46問 × 90% 切り上げ
    questions,
  }
}
