import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useNavigation, useSearchParams } from "react-router";
import type { movie } from "~/movies/types";
import { Card, CardSkeleton } from "~/movies/card";
import { SORT_LABELS, sortMovies, type SortKey } from "~/movies/sorts";
import { MatchBar } from "~/movies/MatchBar";

const currentYear = new Date().getFullYear()
const years = Array.from({ length: 30 }, (_, i) => currentYear - i)

// Native <select> styled as a dark pill: keeps keyboard + mobile pickers working
function PillSelect({ label, value, onChange, children }: { label: string, value: string | number, onChange: (value: string) => void, children: ReactNode }) {
  return (
    <label className="flex items-center gap-2 text-sm text-zinc-400">
      {label}
      <span className="relative">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="cursor-pointer appearance-none rounded-full bg-zinc-900 py-2 pr-9 pl-4 font-medium text-white ring-1 ring-white/10 transition hover:ring-white/30 focus:ring-2 focus:ring-white/50 focus:outline-none"
        >
          {children}
        </select>
        <span aria-hidden className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-xs text-zinc-400">▾</span>
      </span>
    </label>
  )
}

export function Welcome({movies, genreNames, year}: {movies: movie[], genreNames: Record<number, string>, year: number}) {
  const [, setSearchParams] = useSearchParams()
  const loading = useNavigation().state === "loading"

  // Only swap in skeleton cards if loading takes longer than 200 ms,
  // so a quick (cached) year change doesn't flash placeholders
  const [showSkeletons, setShowSkeletons] = useState(false)
  useEffect(() => {
    if (!loading) return setShowSkeletons(false)
    const t = setTimeout(() => setShowSkeletons(true), 200)
    return () => clearTimeout(t)
  }, [loading])

  // Sort lives in React state: changing it re-renders instantly, no request to the server
  const [sort, setSort] = useState<SortKey>("popular")

  // Jev match scores for the movies on screen. Tagged with the year they were made for,
  // so changing the year clears them.
  const [scores, setScores] = useState<{ year: number, byId: Record<number, number> } | null>(null)
  const byId = scores?.year === year ? scores.byId : undefined
  const onScores = useCallback((next: Record<number, number>) => {
    setScores({ year, byId: next })
    setSort("match")
  }, [year])

  // "Best match" only exists while scores do; otherwise fall back to popularity
  const activeSort: SortKey = sort === "match" && !byId ? "popular" : sort
  const sortedMovies = sortMovies(movies, activeSort, byId)

  // Changing the year refetches (new URL → loader runs) and goes back to page 1
  const changeYear = (value: string) =>
    setSearchParams((prev) => {
      prev.set("year", value)
      prev.delete("page")
      return prev
    })

  return (
    <div className="mx-auto max-w-7xl px-4 pt-16 pb-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">{year} movies</h1>
          <p className="text-sm text-zinc-400">{loading ? "Loading…" : `${movies.length} results`}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <PillSelect label="Year" value={year} onChange={changeYear}>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </PillSelect>
          <PillSelect label="Sort" value={activeSort} onChange={(v) => setSort(v as SortKey)}>
            {Object.entries(SORT_LABELS)
              .filter(([key]) => key !== "match" || byId)
              .map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </PillSelect>
        </div>
      </div>

      <MatchBar movies={movies} onScores={onScores} />

      {showSkeletons ? (
        // Slow load: placeholder cards with a shimmer, same grid and card shape as the real ones
        <main aria-busy="true" aria-label="Loading movies" className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: Math.min(movies.length, 20) || 8 }, (_, i) => <CardSkeleton key={i} />)}
        </main>
      ) : movies.length === 0 ? (
        <p className="mt-16 text-center text-zinc-400">No movies found for {year}.</p>
      ) : (
        // Dim the grid during the first 200 ms of a load so the change feels responsive
        <main className={`mt-6 grid grid-cols-1 gap-6 transition-opacity sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 ${loading ? "opacity-50" : ""}`}>
{sortedMovies.map((m) => (
  <Card
    key={m.id}
    {...m}
    genres={m.genre_ids.map((id) => genreNames[id]).filter(Boolean)}
    matchPct={byId?.[m.id]}
  />
))}
        </main>
      )}
    </div>
  );
}
