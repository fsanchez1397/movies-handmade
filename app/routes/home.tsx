import type { Route } from "./+types/home";
import { Welcome } from "../welcome/welcome";
import type { movie } from "~/movies/types";

const GET_MOVIES = "/discover/movie" 
const BASE_URL = `https://api.themoviedb.org/3`

const CACHE_TTL = 60 * 60 * 1000 // 1 hour
const MAX_ENTRIES = 500 // ~20 movies per page → roughly 5–10 MB at most
const cache = new Map<string, { movies: movie[], time: number }>()

// Genre list rarely changes: fetch once, keep until the server restarts
let genreNames: Record<number, string> | null = null

async function getGenreNames(): Promise<Record<number, string>> {
  if (genreNames) return genreNames
  try {
    const res = await fetch(`${BASE_URL}/genre/movie/list?api_key=${process.env.TMDB_API_KEY}`)
    if (!res.ok) return {}
    const data: { genres: { id: number, name: string }[] } = await res.json()
    genreNames = Object.fromEntries(data.genres.map((g) => [g.id, g.name]))
    return genreNames
  } catch {
    return {}
  }
}

export async function loader ({ request }: Route.LoaderArgs): Promise<{moviesList: movie[], genreNames: Record<number, string>, year: number, test: number}> {

  const params = new URL(request.url).searchParams
  const year = Number(params.get("year")) || new Date().getFullYear()
  const page = Number(params.get("page")) || 1
  const key = `${year}-${page}`
  const test = 123
  const genreNames = await getGenreNames()

  const cached = cache.get(key)
  if (cached && Date.now() - cached.time < CACHE_TTL) {
    return { moviesList: cached.movies, genreNames, year, test }
  }

  const moviesUrl = `${BASE_URL}${GET_MOVIES}?api_key=${process.env.TMDB_API_KEY}&primary_release_year=${year}&page=${page}`

  const fetchMovies = async (): Promise<movie[]> => {

    if(!moviesUrl){
      console.error("No URL provided")
      return []
    }

    try {
      const res = await fetch(moviesUrl)
      if (!res.ok) return []
      const data = await res.json()

      return data.results
    }
    catch(err){
    return []
    }
  }

  const moviesList = await fetchMovies()

  if (moviesList.length > 0) {
    cache.delete(key) // re-insert so it moves to the end (newest)
    if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value!) // drop oldest
    cache.set(key, { movies: moviesList, time: Date.now() })
  }

  return {moviesList, genreNames, year, test}
}
  
export function meta({}: Route.MetaArgs) {
  return [
    { title: "New React Router App" },
    { name: "description", content: "Welcome to React Router!" },
  ];
}

export default function Home({loaderData}: Route.ComponentProps) {
  return <Welcome movies={loaderData.moviesList} genreNames={loaderData.genreNames} year={loaderData.year}/>;
}
