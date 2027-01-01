import { getMopedTestQuestionGroups } from '@/lib/moped-test/questionGroups'
import styles from './page.module.css'

/**
 * 収録しているすべての問題と解説の一覧。答えと解説は、問題を開くまで隠す
 */
export function QuestionCatalog() {
  const groups = getMopedTestQuestionGroups()
  const total = groups.reduce((sum, group) => sum + group.questions.length, 0)

  return (
    <section className={styles.guideSection} aria-labelledby="catalog">
      <h2 id="catalog" className={styles.guideTitle}>
        問題と解説の一覧
      </h2>
      <p>
        収録している{total}
        問を分野ごとにまとめました。問題を選ぶと、答えと解説が開きます。
      </p>
      {groups.map(({ id, title, questions }) => (
        <div key={id} className={styles.catalogGroup}>
          <h3>
            {title}（{questions.length}問）
          </h3>
          {questions.map((question) => (
            <details key={question.questionId} className={styles.catalogItem}>
              <summary>
                {question.statement}
                {question.imagePath && (
                  // biome-ignore lint/performance/noImgElement: 画像 URL を next/image を通さずに表示する
                  <img
                    src={`/${question.imagePath}`}
                    alt="問題の図"
                    className={styles.catalogImage}
                    loading="lazy"
                  />
                )}
              </summary>
              <p className={styles.catalogAnswer}>
                答え：
                {question.correctAnswer === 'true' ? '○ 正しい' : '✕ 誤り'}
              </p>
              <p>{question.explanation}</p>
            </details>
          ))}
        </div>
      ))}
    </section>
  )
}
