<<<<<<< HEAD
# BitChord YouTube Playlist Metadata Add-on

A small Express server that exposes metadata from one YouTube playlist through a search endpoint.

**Playlist ID configured by default:** `PLvCiijrWw9iUquZLnmivrLc574yqJZeHW`

## Important: metadata only

This project reads playlist item metadata (video title, channel/artist label, thumbnail and YouTube video URL). It does **not** extract, proxy, download, or stream YouTube audio. The `/stream/:id` endpoint intentionally returns HTTP 404.

The add-on's manifest and response shapes should be checked against the exact BitChord version you use. This implementation uses the protocol shape discussed during setup (`/manifest.json` and `/search?q=...`).

## Requirements

- Node.js 18 or newer
- A Google Cloud API key with **YouTube Data API v3** enabled
- A playlist accessible to the API key (public or otherwise authorized)

## Run locally

1. Copy `.env.example` to `.env`.
2. Set `YOUTUBE_API_KEY` in `.env`.
3. Optionally change `PLAYLIST_ID`.
4. Install dependencies and start:

```bash
npm install
npm run dev
```

Open:

- `http://localhost:3000/health`
- `http://localhost:3000/manifest.json`
- `http://localhost:3000/search`
- `http://localhost:3000/search?q=music`

## YouTube API setup

1. Open https://console.cloud.google.com/
2. Create or select a Google Cloud project.
3. Enable **YouTube Data API v3**.
4. Create an API key under APIs & Services → Credentials.
5. Put the key in `.env` as `YOUTUBE_API_KEY`.

Do not commit `.env` or publish your API key. Restrict the key to the YouTube Data API where possible.

## Deploy on Render

1. Push this folder to a GitHub repository. Do not commit `.env`.
2. In Render, create a **Web Service** connected to that repository.
3. Set:
   - Build command: `npm install`
   - Start command: `npm start`
4. Add environment variables:
   - `YOUTUBE_API_KEY` = your API key
   - `PLAYLIST_ID` = `PLvCiijrWw9iUquZLnmivrLc574yqJZeHW`
5. Deploy.

Your service URL will look like `https://your-service-name.onrender.com`. Try `/health`, `/manifest.json`, and `/search` before adding it to BitChord.

## Notes

- Playlist results are cached in memory for 10 minutes.
- The YouTube Data API returns up to 50 playlist entries per page; this server follows pagination.
- Deleted or unavailable videos are skipped.
- A metadata-only source may not satisfy a BitChord version that requires every source to provide playable streams.
=======
# bitchord-youtube-playlist-addon
>>>>>>> 73414c435d4bfd74c6fee45e08fb0bed1de5af1d
