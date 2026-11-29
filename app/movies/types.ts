export type movie = {
    id: number,
    title: string,
    overview: string,
    poster_path: string | null,
    backdrop_path: string | null,
    release_date: string,
    vote_average: number,
    vote_count: number,
    genre_ids: number[]
}
