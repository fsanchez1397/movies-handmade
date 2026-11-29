# Movies Handmade

Browse popular movies by year, watch trailers, and tell Jev what kind of movie you like to rank the list.

Built with React Router (framework mode, SSR), TypeScript and Tailwind.

## Run it

Requires Node 22.9 or newer.

Copy `example.env` to `.env` and fill in both keys:

```
TMDB_API_KEY=your_tmdb_key
TYPESAFE_API_KEY=your_typesafe_key
```

Then:

```bash
npm i && npm start
```

Open http://localhost:3000. `npm start` builds the app and runs the production server.

For development with hot reload, use `npm run dev` (http://localhost:5173).

## Features

**1. Year filter with an in-memory cache.** Picking a year loads that year's movies from TMDB on the server. Results are cached in memory for 1 hour, so switching back to a year you already viewed is instant and doesn't call TMDB again.

**2. Jev match ratings.** Type or speak (🎤) what kind of movie you like. The server sends your request and each movie's title and description to Jev (TypeSafe AI) in one call. Jev rates how well each movie fits, and every card gets a custom "92% match" badge. The grid then sorts by "Best match". Changing the year clears the ratings.

**3. Accessible trailer player.** The trailer opens in a native `<dialog>`: focus moves into it, Esc closes it, the page behind can't be reached with the keyboard, and focus returns to the button that opened it. Closing it stops the video.

**4. Loading states.** If a new year takes more than 200 ms to load, each card is replaced by a placeholder of the same shape (image, title, date, genres, description, button) with a soft shimmer sweeping across it. Each movie image also shows a shimmer until it downloads, then fades in. People with "reduce motion" turned on see still placeholders.

**5. API keys stay on the server.** TMDB and Jev are only called from route loaders, actions and `.server.ts` files, so neither key is ever sent to the browser.

## Key files

- `app/routes/home.tsx`: loads movies for the selected year, with the in-memory cache
- `app/routes/api.recommend.ts`: `POST /api/recommend`, validates the request and returns Jev's ratings
- `app/movies/jev.server.ts`: the Jev call and the rating rubric
- `app/routes/api.trailer.ts`: finds a movie's YouTube trailer (cached for a day)
- `app/movies/card.tsx`: movie card, match badge and the trailer dialog
- `app/welcome/welcome.tsx`: page layout, year filter, sorting and the match bar
