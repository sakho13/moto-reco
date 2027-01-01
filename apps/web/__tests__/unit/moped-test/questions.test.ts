import { describe, expect, it } from 'vitest'
import { loadMopedTestQuestions } from '@/lib/moped-test/csvLoader'
import { getMopedTestQuestionGroups } from '@/lib/moped-test/questionGroups'
import { getMopedTestQuestionSet } from '@/lib/moped-test/questions'

describe('getMopedTestQuestionGroups', () => {
  it('すべての問題を重複なく分野に分ける', () => {
    const groupedIds = getMopedTestQuestionGroups().flatMap(({ questions }) =>
      questions.map(({ questionId }) => questionId)
    )
    const allIds = loadMopedTestQuestions().map(({ questionId }) => questionId)

    expect([...groupedIds].sort()).toEqual([...allIds].sort())
  })

  it('問題のない分野を含まない', () => {
    for (const { questions } of getMopedTestQuestionGroups()) {
      expect(questions.length).toBeGreaterThan(0)
    }
  })

  it('図のある問題だけを標識の分野に入れる', () => {
    for (const { id, questions } of getMopedTestQuestionGroups()) {
      for (const { imagePath } of questions) {
        expect(imagePath !== undefined).toBe(id === 'signs')
      }
    }
  })
})

describe('getMopedTestQuestionSet', () => {
  it('本番の文章問題と同じ46問を重複なく出題する', () => {
    const { questions, questionCount } = getMopedTestQuestionSet()

    expect(questionCount).toBe(46)
    expect(new Set(questions.map(({ questionId }) => questionId)).size).toBe(46)
  })
})
