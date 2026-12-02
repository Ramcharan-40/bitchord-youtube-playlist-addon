import express from "express";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.YOUTUBE_API_KEY;
const PLAYLIST_ID =
  process.env.PLAYLIST_ID || "PLvCiijrWw9iUquZLnmivrLc574yqJZeHW";

const CACHE_TTL_MS = 10 * 60 * 1000;
let cachedTracks = [];
let lastFetchedAt = 0;

const manifest = {
  id: "ram.youtube.playlist",
  name: "My YouTube Playlist",
  version: "1.0.0",
  description: "Search metadata from a YouTube playlist",
  resources: ["search"],
  allowDownloads: 0
};

async function fetchPlaylistMetadata() {
  if (!API_KEY) {
    throw new Error("Missing YOUTUBE_API_KEY environment variable.");
  }

  const tracks = [];
  let pageToken;

  do {
    const params = new URLSearchParams({
      part: "snippet",
      playlistId: PLAYLIST_ID,
      maxResults: "50",
      key: API_KEY
    });

    if (pageToken) params.set("pageToken", pageToken);

    const response = await fetch(
      `https://www.googleapis.com/youtube/v3/playlistItems?${params}`
    );

    const data = await response.json();

    if (!response.ok) {
      const message =
        data?.error?.message || `YouTube API request failed (${response.status})`;
      throw new Error(message);
    }

    for (const item of data.items || []) {
      const snippet = item.snippet;
      const videoId = snippet?.resourceId?.videoId;

      // Skip deleted/private/unavailable playlist entries.
      if (!videoId || !snippet?.title) continue;

      const thumbnails = snippet.thumbnails || {};
      tracks.push({
        id: `youtube:${videoId}`,
        title: snippet.title,
        artist:
          snippet.videoOwnerChannelTitle ||
          snippet.channelTitle ||
          "Unknown channel",
        album: "My YouTube Playlist",
        artworkURL:
          thumbnails.high?.url ||
          thumbnails.medium?.url ||
          thumbnails.default?.url ||
          `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        externalURL: `https://www.youtube.com/watch?v=${videoId}`
      });
    }

    pageToken = data.nextPageToken;
  } while (pageToken);

  return tracks;
}

async function getTracks() {
  const now = Date.now();

  if (cachedTracks.length && now - lastFetchedAt < CACHE_TTL_MS) {
    return cachedTracks;
  }

  const freshTracks = await fetchPlaylistMetadata();
  cachedTracks = freshTracks;
  lastFetchedAt = now;
  return cachedTracks;
}

app.get("/", (_req, res) => {
  res.json({
    name: manifest.name,
    status: "running",
    mode: "metadata-only",
    manifest: "/manifest.json",
    search: "/search?q=your-search"
  });
});

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.get("/manifest.json", (_req, res) => {
  res.json(manifest);
});

app.get("/search", async (req, res) => {
  try {
    const query = String(req.query.q || "").trim().toLocaleLowerCase();
    const tracks = await getTracks();

    const results = tracks.filter((track) => {
      const searchable = `${track.title} ${track.artist} ${track.album}`
        .toLocaleLowerCase();
      return !query || searchable.includes(query);
    });

    res.json({ tracks: results });
  } catch (error) {
    console.error("Playlist search failed:", error.message);
    res.status(502).json({
      error: "Unable to load YouTube playlist metadata",
      details: error.message
    });
  }
});

// This project intentionally provides metadata only, not YouTube audio streams.
app.get("/stream/:id", (_req, res) => {
  res.status(404).json({
    error: "Metadata-only add-on: audio streaming is not provided.",
    message: "Use an independently authorized playback source."
  });
});

app.listen(PORT, () => {
  console.log(`BitChord YouTube playlist add-on listening on port ${PORT}`);
});
