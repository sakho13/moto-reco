import styles from './UnusedFeatureBadge.module.css'

type Props = {
  /**
   * 置き方
   * - `corner`: 親要素の右上に重ねる（親要素に `position: relative` が要る）
   * - `circle`: 丸い親要素の円周の右上に重ねる（親要素に `position: relative` が要る）
   * - `inline`: 文字の並びの中に置く
   */
  placement?: 'corner' | 'circle' | 'inline'
  /** PC幅（1024px〜）では出さない */
  hideOnDesktop?: boolean
}

/**
 * まだ使っていない機能の入口に付ける印
 *
 * @remarks
 * 支援技術には読ませず、ボタンやリンクのアクセシブルネームを変えない。
 */
export function UnusedFeatureBadge({
  placement = 'corner',
  hideOnDesktop = false,
}: Props) {
  const className = [
    styles.badge,
    styles[placement],
    hideOnDesktop ? styles.hideOnDesktop : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <span
      className={className}
      aria-hidden="true"
      data-unused-feature-badge=""
    />
  )
}
