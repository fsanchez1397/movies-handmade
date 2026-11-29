import type { movie } from "./types"

// Dropdown options, in display order. The keys are what the sort state holds.
// "match" is only offered while Jev scores exist.
export const SORT_LABELS = {
  popular: "Most popular",
  newest: "Newest",
  title: "Title A–Z",
  match: "Best match",
} as const

export type SortKey = keyof typeof SORT_LABELS // "popular" | "newest" | "title" | "match"

// Sorts the movies already loaded in the browser (no request). Copies first: .sort() changes the array it's called on.
export const sortMovies = (movies: movie[], sort: SortKey, scores?: Record<number, number>): movie[] => {
  if (sort === "newest") return [...movies].sort((a, b) => b.release_date.localeCompare(a.release_date)) // "2026-11-18" strings sort like dates
  if (sort === "title") return [...movies].sort((a, b) => a.title.localeCompare(b.title))
  // .sort() is stable, so movies with the same score keep TMDB's popularity order
  if (sort === "match" && scores) return [...movies].sort((a, b) => (scores[b.id] ?? -1) - (scores[a.id] ?? -1))
  return movies // "popular": TMDB already sends them in popularity order
}
