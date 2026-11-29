import type { movie } from "./types"

// Dropdown options, in display order. The keys are what the sort state holds.
export const SORT_LABELS = {
  popular: "Most popular",
  newest: "Newest",
  title: "Title A–Z",
} as const

export type SortKey = keyof typeof SORT_LABELS // "popular" | "newest" | "title"

// Sorts the movies already loaded in the browser (no request). Copies first: .sort() changes the array it's called on.
export const sortMovies = (movies: movie[], sort: SortKey): movie[] => {
  if (sort === "newest") return [...movies].sort((a, b) => b.release_date.localeCompare(a.release_date)) // "2026-11-18" strings sort like dates
  if (sort === "title") return [...movies].sort((a, b) => a.title.localeCompare(b.title))
  return movies // "popular": TMDB already sends them in popularity order
}
