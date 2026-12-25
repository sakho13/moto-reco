import type { BlogSummary } from '@/lib/microcms/types'

const RELATED_BLOG_COUNT = 3

type BlogTerms = Pick<BlogSummary, 'keyword' | 'tags'>

function extractTerms(blog: BlogTerms): Set<string> {
  const tagTerms = (blog.tags ?? '').split(/[,\s]+/)
  return new Set([...blog.keyword, ...tagTerms].filter(Boolean))
}

/**
 * キーワードとタグに含まれる語の一致で、関連の強い順に記事を選ぶ
 *
 * @remarks
 * 多くの記事に共通する語ほど軽く扱い、全記事に共通する語は点数に含めない。
 * 点数が同じ記事は `blogs` の並び順を保つ。
 */
export function selectRelatedBlogs(
  currentSlug: string,
  blogs: readonly BlogSummary[],
  limit = RELATED_BLOG_COUNT
): BlogSummary[] {
  const entries = blogs.map((blog) => ({ blog, terms: extractTerms(blog) }))
  const current = entries.find(({ blog }) => blog.slug === currentSlug)
  const others = entries.filter(({ blog }) => blog.slug !== currentSlug)

  const documentFrequency = new Map<string, number>()
  for (const { terms } of entries) {
    for (const term of terms) {
      documentFrequency.set(term, (documentFrequency.get(term) ?? 0) + 1)
    }
  }

  const score = (terms: Set<string>): number => {
    let total = 0
    for (const term of current?.terms ?? []) {
      if (!terms.has(term)) continue
      total += Math.log(entries.length / (documentFrequency.get(term) ?? 1))
    }
    return total
  }

  return others
    .map(({ blog, terms }) => ({ blog, score: score(terms) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ blog }) => blog)
}

/**
 * 新しい順に並んだ記事から、指定した記事の前後の記事を返す
 */
export function findAdjacentBlogs(
  currentSlug: string,
  blogs: readonly BlogSummary[]
): { newer: BlogSummary | null; older: BlogSummary | null } {
  const index = blogs.findIndex((blog) => blog.slug === currentSlug)
  if (index === -1) return { newer: null, older: null }

  return {
    newer: blogs[index - 1] ?? null,
    older: blogs[index + 1] ?? null,
  }
}
