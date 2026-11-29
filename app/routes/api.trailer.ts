import type { Route } from "./+types/api.trailer";

// Resource route: no component, just returns JSON. Runs on the server, so the API key stays secret.
// Called from the browser only when someone clicks "Watch trailer" (one request per click, not per card).

type video = { key: string, name: string, site: string, type: string, official: boolean }

const CACHE_TTL = 24 * 60 * 60 * 1000 // 1 day: new trailers get added before release
const cache = new Map<string, { key: string | null, time: number }>()

export async function loader({ params }: Route.LoaderArgs): Promise<{ key: string | null }> {
  const cached = cache.get(params.id)
  if (cached && Date.now() - cached.time < CACHE_TTL) return { key: cached.key }

  try {
    const res = await fetch(`https://api.themoviedb.org/3/movie/${params.id}/videos?api_key=${process.env.TMDB_API_KEY}`)
    if (!res.ok) return { key: null }
    const data: { results: video[] } = await res.json()

    // TMDB sometimes marks fan edits as official, so skip anything with "fan" in the name
    const youtube = data.results.filter((v) => v.site === "YouTube" && !/\bfan\b/i.test(v.name))
    const pick =
      youtube.find((v) => v.type === "Trailer" && v.official) ??
      youtube.find((v) => v.type === "Teaser" && v.official) ??
      youtube.find((v) => v.type === "Trailer") ??
      youtube.find((v) => v.type === "Teaser")

    const key = pick?.key ?? null
    if (cache.size >= 1000) cache.delete(cache.keys().next().value!) // cap memory: drop oldest
    cache.set(params.id, { key, time: Date.now() })
    return { key }
  } catch {
    return { key: null }
  }
}
