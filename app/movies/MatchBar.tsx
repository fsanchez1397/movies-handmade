import { useEffect, useRef, useState, type FormEvent } from "react"
import { useFetcher } from "react-router"
import type { movie } from "./types"
import type { RecommendResponse } from "~/routes/api.recommend"
import { useSpeechRecognition } from "./useSpeechRecognition"

// "What kind of movie do you like?" → POST /api/recommend → Jev scores every loaded movie.
// Hands the results up as { [movieId]: matchPct }.
export function MatchBar({ movies, onScores }: { movies: movie[], onScores: (byId: Record<number, number>) => void }) {
  const fetcher = useFetcher<RecommendResponse>()
  const [text, setText] = useState("")
  const baseText = useRef("") // what was typed before the mic started; speech is added after it

  const speech = useSpeechRecognition("en-US", (transcript) => {
    setText([baseText.current, transcript].filter(Boolean).join(" ").slice(0, 500))
  })

  // Speech support is only known in the browser. Wait until after hydration so the
  // server HTML and the first browser render match.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  // Send results up once per response
  const handled = useRef<RecommendResponse | undefined>(undefined)
  useEffect(() => {
    const data = fetcher.data
    if (fetcher.state !== "idle" || !data || data === handled.current) return
    handled.current = data
    if ("scores" in data) onScores(Object.fromEntries(data.scores.map((s) => [s.id, s.matchPct])))
  }, [fetcher.state, fetcher.data, onScores])

  const busy = fetcher.state !== "idle"
  const canSubmit = text.trim().length >= 2 && movies.length > 0 && !busy

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return
    if (speech.listening) speech.stop()
    fetcher.submit(
      { query: text.trim(), movies: movies.map(({ id, title, overview }) => ({ id, title, overview })) },
      { method: "post", encType: "application/json", action: "/api/recommend" },
    )
  }

  const error = !busy && fetcher.data && "error" in fetcher.data ? fetcher.data.error
    : speech.error === "denied" ? "Microphone access was blocked."
    : speech.error === "other" ? "Couldn't hear that. Try again or type it."
    : ""

  return (
    <form onSubmit={submit} className="mt-6">
      <label htmlFor="match-query" className="text-sm text-zinc-400">What kind of movie do you like?</label>
      <div className="mt-2 flex gap-2">
        <input
          id="match-query"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={500}
          placeholder={speech.listening ? "Listening…" : "e.g. a funny heist movie with a twist"}
          className="min-w-0 flex-1 rounded-full bg-zinc-900 px-4 py-2 text-sm text-white ring-1 ring-white/10 placeholder:text-zinc-500 hover:ring-white/30 focus:ring-2 focus:ring-white/50 focus:outline-none"
        />
        {mounted && speech.supported && (
          <button
            type="button"
            onClick={() => {
              if (speech.listening) return speech.stop()
              baseText.current = text.trim()
              speech.start()
            }}
            aria-pressed={speech.listening}
            aria-label={speech.listening ? "Stop dictation" : "Speak instead of typing"}
            title={speech.listening ? "Stop dictation" : "Speak instead of typing"}
            className={`shrink-0 rounded-full px-3 text-lg ring-1 transition ${
              speech.listening ? "animate-pulse bg-red-500/90 ring-red-400" : "bg-zinc-900 ring-white/10 hover:ring-white/30"
            }`}
          >
            🎤
          </button>
        )}
        <button
          type="submit"
          disabled={!canSubmit}
          className="shrink-0 rounded-full bg-white px-5 text-sm font-semibold text-black hover:bg-zinc-200 disabled:opacity-40"
        >
          {busy ? "Scoring…" : "Ask"}
        </button>
      </div>
      <p role="status" className="mt-1 h-5 text-sm text-red-400">{error}</p>
    </form>
  )
}
