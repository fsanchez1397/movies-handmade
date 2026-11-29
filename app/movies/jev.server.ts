// Server-only (".server" keeps the SDK and API key out of the browser bundle).
// Scores every loaded movie against what the viewer typed, using only title + description.
import {
  APIConnectionError,
  AuthenticationError,
  PermissionDeniedError,
  RateLimitError,
  TypeSafeClient,
  score,
  type ScoreQuestion,
} from "@typesafe-ai/sdk"

const OVERVIEW_MAX = 300

/** Rubric for "how well does this movie match the request", lowest first. */
const MATCH_LEVELS = [
  "Not a match: contradicts or ignores what the viewer asked for",
  "Weak match: shares only a minor element with the request",
  "Partial match: fits part of the request but misses key parts",
  "Strong match: fits most of what the viewer asked for",
  "Excellent match: exactly the kind of movie the viewer asked for",
] as const

/** Jev answers with an expected level (0 … 4, can be fractional) → 0–100%. */
const toMatchPct = (score: number) => {
  if (!Number.isFinite(score)) return 0
  const pct = (score / (MATCH_LEVELS.length - 1)) * 100
  return Math.round(Math.min(100, Math.max(0, pct)))
}

export type MovieToScore = { id: number, title: string, overview: string }
export type MovieScore = { id: number, matchPct: number }

export const jevEnabled = () => Boolean(process.env.TYPESAFE_API_KEY?.trim())

let client: TypeSafeClient | null = null

export async function scoreMovies(query: string, movies: MovieToScore[]): Promise<MovieScore[]> {
  client ??= new TypeSafeClient({ timeout: 20_000 }) // reads TYPESAFE_API_KEY

  const questions: Record<string, ScoreQuestion<typeof MATCH_LEVELS>> = {}
  movies.forEach((m, i) => {
    questions[`m${i}`] = score(
      `How well does the movie \`movies[${i}]\` ("${m.title}") match what the viewer asked for in \`viewer_request\`?`,
      MATCH_LEVELS,
    )
  })

  const { answers } = await client.systemOne({
    state: {
      viewer_request: query,
      movies: movies.map((m) => ({ title: m.title, overview: m.overview.slice(0, OVERVIEW_MAX) })),
    },
    questions,
  })

  return movies.map((m, i) => ({ id: m.id, matchPct: toMatchPct(answers[`m${i}`]?.score ?? 0) }))
}

/** Turns an SDK error into a status code + one-line message for the UI. */
export function describeJevError(err: unknown): { status: number, message: string } {
  if (err instanceof AuthenticationError || err instanceof PermissionDeniedError)
    return { status: 502, message: "Jev rejected the API key. Check TYPESAFE_API_KEY." }
  if (err instanceof RateLimitError)
    return { status: 429, message: "Jev is busy right now. Try again in a moment." }
  if (err instanceof APIConnectionError)
    return { status: 504, message: "Couldn't reach Jev. Try again." }
  return { status: 502, message: "Jev couldn't score these movies. Try again." }
}
