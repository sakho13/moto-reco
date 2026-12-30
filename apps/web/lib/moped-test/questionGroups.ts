import type { ApiResponseMopedTestQuestion } from '@repo/shared-types'
import { loadMopedTestQuestions } from './csvLoader'

type QuestionGroup = {
  id: string
  title: string
  questions: ApiResponseMopedTestQuestion[]
}

const SIGN_GROUP = { id: 'signs', title: '標識' } as const

const DEFAULT_GROUP = { id: 'rules', title: '通行のルール' } as const

const CATEGORY_GROUPS = [
  {
    id: 'driving',
    title: '安全な運転',
    categories: ['安全運転', '運転姿勢', '二輪車特性', '灯火'],
  },
  {
    id: 'preparation',
    title: '服装・点検・事故への備え',
    categories: ['安全装備', '点検整備', '交通事故', '心得'],
  },
] as const

const GROUPS = [DEFAULT_GROUP, SIGN_GROUP, ...CATEGORY_GROUPS]

function findGroupId(question: ApiResponseMopedTestQuestion): string {
  if (question.imagePath) return SIGN_GROUP.id

  const group = CATEGORY_GROUPS.find(({ categories }) =>
    categories.some((category) => category === question.category)
  )
  return group?.id ?? DEFAULT_GROUP.id
}

/**
 * 収録しているすべての問題を、分野ごとにまとめて返す
 *
 * @remarks
 * 図のある問題は「標識」、どの分野にも当てはまらない問題は「通行のルール」に入れる。
 */
export function getMopedTestQuestionGroups(): QuestionGroup[] {
  const questions = loadMopedTestQuestions()

  return GROUPS.map(({ id, title }) => ({
    id,
    title,
    questions: questions.filter((question) => findGroupId(question) === id),
  }))
}
