import Link from 'next/link'
import type { ReactNode } from 'react'
import styles from './page.module.css'

const EXAM_OUTLINE: readonly { label: string; value: string }[] = [
  {
    label: '出題数と配点',
    value:
      '文章問題が46問（1問1点）、イラスト問題が2問（1問2点）の50点満点です。イラスト問題は、1問につき3つある設問のすべてに正解したときだけ得点になります。',
  },
  { label: '合格の基準', value: '90%以上の成績（50点満点で45点以上）です。' },
  {
    label: '試験時間',
    value: '30分です（愛知県警察の案内による）。',
  },
  { label: '受験できる年齢', value: '16歳以上です。' },
  {
    label: '視力の基準',
    value:
      '両眼で0.5以上が必要です。眼鏡やコンタクトレンズを使ってもかまいません。一眼が見えない場合は、もう一眼の視力が0.5以上で、視野が左右150度以上あることが条件です。',
  },
  {
    label: '原付講習',
    value:
      '免許を受けるには、実技を含む3時間の講習が必要です。学科試験の前に受けるか後に受けるかは、都道府県によって異なります。',
  },
]

const KEY_POINTS: readonly { title: string; body: ReactNode }[] = [
  {
    title: '「徐行」と「一時停止」',
    body: (
      <p>
        徐行は、すぐに停止できるような速度で進むことです。決まった速度があるわけではなく、「半分に減速すれば徐行」という問題は誤りになります。一方、横断歩道や自転車横断帯の手前に止まっている車があるときは、徐行では足りません。その車の前方に出る前に、一時停止が必要です（道路交通法38条2項）。
      </p>
    ),
  },
  {
    title: '二段階右折が必要な交差点',
    body: (
      <p>
        対象は、信号機などで交通整理が行われている交差点です。そのうち、二段階右折の標識がある交差点と、片側の車両通行帯が3つ以上ある交差点で必要になります（道路交通法34条5項）。車両通行帯の数には、右折用や左折用の通行帯も含めます。ただし「小回り」の標識があれば、3つ以上でも二段階右折はしません。
      </p>
    ),
  },
  {
    title: '合図は「30メートル手前」か「3秒前」か',
    body: (
      <p>
        右左折と転回は30メートル手前、進路変更は3秒前です（道路交通法施行令21条）。「右折の3秒前」「転回の3秒前」のように、組み合わせを入れ替えた問題に注意してください。環状交差点では、入るときの合図は不要で、出るときに必要です。
      </p>
    ),
  },
  {
    title: '125ccでも「原付」になる新基準原付',
    body: (
      <>
        <p>
          総排気量が125cc以下で、最高出力を4.0kW以下に抑えたバイクも、原付免許で運転できます。排気量が大きくても、交通ルールは50ccの原付と同じです。法定速度は時速30キロメートル、二人乗りは禁止で、二段階右折も必要です。
        </p>
        <p>
          制度の背景は
          <Link
            className={styles.link}
            href="/blog/new-standard-moped-50cc-emissions-catalyst"
          >
            新基準原付が必要になった理由
          </Link>
          、ほかの免許との違いは
          <Link
            className={styles.link}
            href="/blog/motorcycle-license-classification"
          >
            バイク免許の種類と選び方
          </Link>
          で解説しています。
        </p>
      </>
    ),
  },
]

/**
 * 学科試験の概要と、間違えやすいポイントの解説
 */
export function ExamGuide() {
  return (
    <>
      <section className={styles.guideSection} aria-labelledby="exam-outline">
        <h2 id="exam-outline" className={styles.guideTitle}>
          原付免許の学科試験の概要
        </h2>
        <dl className={styles.outlineList}>
          {EXAM_OUTLINE.map(({ label, value }) => (
            <div key={label} className={styles.outlineRow}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <p className={styles.guideNote}>
          受付時間・手数料・持ち物は都道府県ごとに異なります。受験する前に、お住まいの都道府県の警察の案内を確認してください。
        </p>
      </section>

      <section className={styles.guideSection} aria-labelledby="key-points">
        <h2 id="key-points" className={styles.guideTitle}>
          間違えやすいポイント
        </h2>
        {KEY_POINTS.map(({ title, body }) => (
          <div key={title} className={styles.keyPoint}>
            <h3>{title}</h3>
            {body}
          </div>
        ))}
      </section>
    </>
  )
}
