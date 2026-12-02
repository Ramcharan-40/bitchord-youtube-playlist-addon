
import express from "express";
import dotenv from "dotenv";

dotenv.config();

const app = express();

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.YOUTUBE_API_KEY;

const PLAYLIST_ID =
  process.env.PLAYLIST_ID ||
  "PLvCiijrWw9iUquZLnmivrLc574yqJZeHW";

// Optional search alias
const PLAYLIST_SEARCH_NAME =
  process.env.PLAYLIST_SEARCH_NAME || "RGV About Music";

const CACHE_TTL_MS = 10 * 60 * 1000;

let cachedTracks = [];
let cachedPlaylistTitle = "";
let lastFetchedAt = 0;

const manifest = {
  id: "ram.youtube.playlist",
  name: "My YouTube Playlist",
  version: "1.0.0",
  description: "Search metadata from a YouTube playlist",
  resources: ["search"],
  allowDownloads: 0
};

// Fetch actual YouTube playlist title
async function fetchPlaylistTitle() {
  const params = new URLSearchParams({
    part: "snippet",
    id: PLAYLIST_ID,
    key: API_KEY
  });

  const response = await fetch(
    `https://www.googleapis.com/youtube/v3/playlists?${params}`
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data?.error?.message ||
      `YouTube playlist request failed (${response.status})`
    );
  }

  if (!data.items?.length) {
    throw new Error(
      "Playlist not found. Check your PLAYLIST_ID and playlist visibility."
    );
  }

  return data.items[0].snippet.title;
}

// Fetch all playlist videos
async function fetchPlaylistMetadata() {
  if (!API_KEY) {
    throw new Error(
      "Missing YOUTUBE_API_KEY environment variable."
    );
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

    if (pageToken) {
      params.set("pageToken", pageToken);
    }

    const response = await fetch(
      `https://www.googleapis.com/youtube/v3/playlistItems?${params}`
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data?.error?.message ||
        `YouTube API request failed (${response.status})`
      );
    }

    for (const item of data.items || []) {
      const snippet = item.snippet;
      const videoId = snippet?.resourceId?.videoId;

      // Skip unavailable videos
      if (!videoId || !snippet?.title) {
        continue;
      }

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

        externalURL:
          `https://www.youtube.com/watch?v=${videoId}`
      });
    }

    pageToken = data.nextPageToken;

  } while (pageToken);

  return tracks;
}

// Load and cache playlist information
async function getTracks() {
  const now = Date.now();

  if (
    lastFetchedAt &&
    now - lastFetchedAt < CACHE_TTL_MS
  ) {
    return cachedTracks;
  }

  const [freshTracks, playlistTitle] = await Promise.all([
    fetchPlaylistMetadata(),
    fetchPlaylistTitle()
  ]);

  cachedTracks = freshTracks;
  cachedPlaylistTitle = playlistTitle;
  lastFetchedAt = Date.now();

  console.log("Playlist:", cachedPlaylistTitle);
  console.log("Total tracks:", cachedTracks.length);

  return cachedTracks;
}

// Home endpoint
app.get("/", (_req, res) => {
  res.json({
    name: manifest.name,
    status: "running",
    playlist: cachedPlaylistTitle || PLAYLIST_SEARCH_NAME,
    manifest: "/manifest.json",
    search: "/search?q=RGV%20About%20Music",
    health: "/health"
  });
});

// Health check
app.get("/health", async (_req, res) => {
  try {
    const tracks = await getTracks();

    res.json({
      status: "ok",
      playlist: cachedPlaylistTitle,
      totalTracks: tracks.length
    });

  } catch (error) {
    res.status(502).json({
      status: "error",
      message: error.message
    });
  }
});

// Manifest endpoint
app.get("/manifest.json", (_req, res) => {
  res.json(manifest);
});

// Search endpoint
app.get("/search", async (req, res) => {
  try {
    const query = String(req.query.q || "")
      .trim()
      .toLowerCase();

    const tracks = await getTracks();

    // Check whether the search matches the playlist name
    const playlistMatches =
      query.length > 0 &&
      (
        cachedPlaylistTitle.toLowerCase().includes(query) ||
        PLAYLIST_SEARCH_NAME.toLowerCase().includes(query)
      );

    // Search individual tracks
    const results = tracks.filter((track) => {
      const searchable = [
        track.title,
        track.artist,
        track.album,
        cachedPlaylistTitle,
        PLAYLIST_SEARCH_NAME
      ]
        .join(" ")
        .toLowerCase();

      return (
        !query ||
        playlistMatches ||
        searchable.includes(query)
      );
    });

    res.json({
      tracks: results
    });

    console.log(
      `Search: "${query}" | Results: ${results.length}`
    );

  } catch (error) {
    console.error(
      "Playlist search failed:",
      error.message
    );

    res.status(502).json({
      error: "Unable to load YouTube playlist metadata",
      details: error.message
    });
  }
});

// Metadata-only streaming endpoint
// Actual audio playback is not implemented.
app.get("/stream/:id", (_req, res) => {
  res.status(404).json({
    error: "Audio streaming is not available.",
    message:
      "This add-on currently provides YouTube playlist metadata only."
  });
});

// Start server
app.listen(PORT, () => {
  console.log(
    `BitChord YouTube playlist add-on running on port ${PORT}`
  );

  console.log("Playlist ID:", PLAYLIST_ID);
  console.log("Search alias:", PLAYLIST_SEARCH_NAME);
});
