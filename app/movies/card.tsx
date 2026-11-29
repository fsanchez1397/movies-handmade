import { useEffect, useRef, useState } from "react"
import { useFetcher } from "react-router"
import type { movie } from "./types"
import type { loader as trailerLoader } from "~/routes/api.trailer"

const MAX_GENRES = 2

// timeZone UTC: "2026-11-18" is parsed as UTC midnight; without it, US time zones show Nov 17
const formatDate = (date: string) =>
  new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })

export const Card = ({id, poster_path, backdrop_path, title, overview, release_date, vote_average, vote_count, genres, matchPct}: movie & { genres: string[], matchPct?: number }) => {
    const trailer = useFetcher<typeof trailerLoader>()
    const [open, setOpen] = useState(false)
    const dialogRef = useRef<HTMLDialogElement>(null)

    // Image fades in once it has downloaded; a shimmer shows until then.
    // The image can finish before React hydrates (onLoad already fired), so also check .complete.
    const imgRef = useRef<HTMLImageElement>(null)
    const [imgLoaded, setImgLoaded] = useState(false)
    useEffect(() => { if (imgRef.current?.complete) setImgLoaded(true) }, [])

    const openTrailer = () => {
      setOpen(true) // renders the video inside the dialog
      // showModal() gives us Esc-to-close, focus moved inside, the page behind made inert,
      // and focus returned to the button that opened it when it closes
      dialogRef.current?.showModal()
      if (!trailer.data) trailer.load(`/api/trailer/${id}`) // fetch once per card, only on click
    }

    return (
      <>
      {/* flex-col + h-full: the grid stretches every card in a row to the same height.
          group: lets children react to hovering anywhere on the card (group-hover:).
          motion-safe: movement is skipped for people with "reduce motion" turned on */}
      <div className="group flex h-full flex-col overflow-hidden rounded-2xl bg-zinc-900 text-white shadow-lg ring-1 ring-transparent transition duration-200 hover:shadow-xl hover:ring-white/20 motion-safe:hover:-translate-y-1">
        <div className="relative overflow-hidden">
          {/* 16:9 backdrop keeps cards short. No backdrop → top of the poster, cropped to the same box */}
          {(backdrop_path || poster_path) && !imgLoaded && <div aria-hidden className="skeleton absolute inset-0" />}
          {backdrop_path || poster_path ? (
            <img
              ref={imgRef}
              onLoad={() => setImgLoaded(true)}
              onError={() => setImgLoaded(true)}
              src={backdrop_path ? `https://image.tmdb.org/t/p/w780${backdrop_path}` : `https://image.tmdb.org/t/p/w500${poster_path}`}
              alt={`${title} still`}
              className={`aspect-video w-full object-cover object-top transition duration-500 motion-safe:group-hover:scale-105 ${imgLoaded ? "opacity-100" : "opacity-0"}`}
            />
          ) : (
            <div className="flex aspect-video w-full items-center justify-center bg-zinc-800 text-sm text-zinc-500">No image</div>
          )}
          {/* Play overlay: fades in on hover (or keyboard focus) and opens the trailer */}
          <button
            onClick={openTrailer}
            aria-label={`Watch ${title} trailer`}
            className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition duration-200 group-hover:bg-black/40 group-hover:opacity-100 focus-visible:bg-black/40 focus-visible:opacity-100"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/90 pl-1 text-xl text-black shadow-lg">▶</span>
          </button>
          {/* Jev match score, only after the viewer asks */}
          {matchPct !== undefined && (
            <span className="pointer-events-none absolute top-3 left-3 rounded-full bg-emerald-500/90 px-2.5 py-1 text-xs font-semibold text-black">
              {matchPct}% match
            </span>
          )}
          {vote_count > 0 && (
            <span className="pointer-events-none absolute top-3 right-3 rounded-full bg-black/75 px-2.5 py-1 text-xs font-semibold">
              ★ {vote_average.toFixed(1)} <span className="font-normal text-zinc-400">({vote_count})</span>
            </span>
          )}
        </div>
        <div className="flex flex-1 flex-col p-3">
          <p className="text-xs text-zinc-500">{id}</p>
          {/* Always reserve 2 lines; longer titles end in "…" and show in full on hover */}
          <p title={title} className="mt-1 line-clamp-2 min-h-14 text-lg leading-7 font-semibold text-zinc-200 transition-colors group-hover:text-white">{title}</p>
          <p className="h-5 text-sm text-zinc-400">{release_date && formatDate(release_date)}</p>
          {/* First 2 genres, then a "+N" tag (hover to see the rest). One line: long names shorten with "…", +N never shrinks */}
          <div className="mt-2 flex h-6 gap-1.5 overflow-hidden">
            {genres.slice(0, MAX_GENRES).map((g) => (
              <span key={g} title={g} className="truncate rounded-full bg-zinc-800 px-2 py-0.5 text-xs text-zinc-300">{g}</span>
            ))}
            {genres.length > MAX_GENRES && (
              <span title={genres.slice(MAX_GENRES).join(", ")} className="shrink-0 rounded-full bg-zinc-800 px-2 py-0.5 text-xs text-zinc-400">
                +{genres.length - MAX_GENRES}
              </span>
            )}
          </div>
          <p className="mt-2 mb-3 line-clamp-2 min-h-10 text-sm leading-5 text-zinc-400">{overview}</p>
          {/* mt-auto pins the button to the bottom so buttons line up across a row */}
          <button
            onClick={openTrailer}
            className="mt-auto w-full rounded-lg bg-white px-3 py-2 text-sm font-semibold text-black hover:bg-zinc-200"
          >
            ▶ Watch trailer
          </button>
        </div>
      </div>

      <dialog
        ref={dialogRef}
        aria-label={`${title} trailer`}
        onClose={() => setOpen(false)} // fires for Esc, the ✕ button and backdrop clicks
        onClick={(e) => { if (e.target === e.currentTarget) dialogRef.current?.close() }} // click landed on the backdrop, not the video
        className="m-auto w-full max-w-4xl overflow-visible bg-transparent p-4 text-white backdrop:bg-black/80"
      >
        <button
          onClick={() => dialogRef.current?.close()}
          aria-label="Close trailer"
          className="absolute -top-6 right-4 text-2xl text-white"
        >
          ✕
        </button>
        {/* Only render the video while open, so closing stops playback */}
        {open && (trailer.data?.key ? (
          <iframe
            src={`https://www.youtube.com/embed/${trailer.data.key}?autoplay=1`}
            title={`${title} trailer`}
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
            className="aspect-video w-full rounded-xl"
          />
        ) : (
          <p role="status" className="text-center">
            {trailer.state === "loading" || !trailer.data ? "Loading trailer…" : "No trailer available"}
          </p>
        ))}
      </dialog>
      </>
    )
}

// Same shape as a Card, with shimmering blocks for each piece. Shown while a new year loads.
export const CardSkeleton = () => (
  <div aria-hidden className="flex h-full flex-col overflow-hidden rounded-2xl bg-zinc-900 shadow-lg">
    <div className="skeleton aspect-video w-full" />
    <div className="flex flex-1 flex-col p-3">
      <div className="skeleton h-3 w-12 rounded" />{/* id */}
      <div className="mt-2 min-h-14 space-y-2">{/* title, 2 lines */}
        <div className="skeleton h-5 w-11/12 rounded" />
        <div className="skeleton h-5 w-2/3 rounded" />
      </div>
      <div className="skeleton h-4 w-24 rounded" />{/* date */}
      <div className="mt-2 flex h-6 gap-1.5">{/* genres */}
        <div className="skeleton h-5 w-16 rounded-full" />
        <div className="skeleton h-5 w-14 rounded-full" />
      </div>
      <div className="mt-2 mb-3 min-h-10 space-y-2">{/* overview, 2 lines */}
        <div className="skeleton h-3.5 w-full rounded" />
        <div className="skeleton h-3.5 w-4/5 rounded" />
      </div>
      <div className="skeleton mt-auto h-9 w-full rounded-lg" />{/* trailer button */}
    </div>
  </div>
)
