import { z } from "zod"
import type { Route } from "./+types/api.recommend"
import { describeJevError, jevEnabled, scoreMovies, type MovieScore } from "~/movies/jev.server"

// Resource route: POST /api/recommend. No component, just JSON.
// The browser sends what the viewer typed + the movies on screen; Jev scores them here on the server.

const Body = z.object({
  query: z.string().trim().min(2).max(500),
  movies: z.array(z.object({ id: z.number(), title: z.string(), overview: z.string() })).min(1).max(40),
})

export type RecommendResponse = { scores: MovieScore[] } | { error: string }

const fail = (error: string, status: number) => Response.json({ error } satisfies RecommendResponse, { status })

export async function action({ request }: Route.ActionArgs) {
  if (!jevEnabled()) return fail("Jev isn't set up: TYPESAFE_API_KEY is missing.", 503)

  const parsed = Body.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return fail("Type at least 2 characters.", 400)

  try {
    const scores = await scoreMovies(parsed.data.query, parsed.data.movies)
    return Response.json({ scores } satisfies RecommendResponse)
  } catch (err) {
    console.error("Jev request failed:", err)
    const { status, message } = describeJevError(err)
    return fail(message, status)
  }
}
