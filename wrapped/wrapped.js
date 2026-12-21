import { EVENTS, trackEvent } from "../shared/analytics.js";
import { deezer, listenbrainz } from "../shared/api.js";
import { exportNodeAsPng, startEstimatedProgress } from "../shared/export.js";
import { initExportBgControls } from "../shared/export-bg.js";
import { exportAnimatedWrappedCard } from "./wrapped-video.js";
import {
  addRecentUser,
  CACHE_TTL_CLOSED,
  CACHE_TTL_WRAPPED,
  getCache,
  setCache,
} from "../shared/storage.js";

const WRAPPED_RANGE = "this_year";
const FALLBACK_DURATION_MS = 3.5 * 60 * 1000;
const LISTENS_PAGE_SIZE = 1000;
const MAX_WRAPPED_PAGES = 50;
const PRELOAD_HISTORY_PAGES = 6;
const CROSSFADE_DURATION_MS = 850;
const WHEEL_LOCK_MS = 620;
const SKIP_INTRO_STORAGE_KEY = "ld_wrapped_skip_intro";
const DEFAULT_STAGE_MESH = Object.freeze({
  c1: "#7c3aed",
  c2: "#4f46e5",
  c3: "#d946ef",
  c4: "#3b82f6",
  variant: "aurora",
});
const TIME_STAGE_MESH = Object.freeze({
  c1: "#8b5cf6",
  c2: "#ec4899",
  c3: "#3b82f6",
  c4: "#6d28d9",
  variant: "flare",
});
const COMPARE_STAGE_MESH = Object.freeze({
  c1: "#6366f1",
  c2: "#3b82f6",
  c3: "#a855f7",
  c4: "#ec4899",
  variant: "horizon",
});
const GENRES_STAGE_MESH = Object.freeze({
  c1: "#a855f7",
  c2: "#f43f5e",
  c3: "#f97316",
  c4: "#4338ca",
  variant: "drift",
});
const FINALE_STAGE_MESH = Object.freeze({
  c1: "#7c3aed",
  c2: "#ec4899",
  c3: "#6366f1",
  c4: "#3b82f6",
  variant: "horizon",
});
const SILENT_WAV_URI = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

const SERVICE_LOGOS = {
  listendeck: `<span class="story-service-wordmark">listendeck<span class="logo-dot">.</span></span>`,
  applemusic: `<svg version="1.2" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 50" width="200" height="50"><path d="M83.57 48.49V15.95h-.24L70.31 48.49h-5.06L52.23 15.95h-.24v32.54h-6.03V4.37h7.72l13.98 35.2h.24l13.98-35.2h7.96v44.12zm40.25 0h-6.27v-5.55h-.24c-1.68 3.86-5.06 6.03-9.88 6.03-6.99 0-11.09-4.58-11.09-12.05V16.19h6.51v19.52c0 4.82 2.41 7.48 6.75 7.48 4.82 0 7.47-3.38 7.47-8.44V16.19h6.51zm17.84-32.79c7.47 0 12.05 4.1 12.29 10.13h-6.02c-.48-3.14-2.65-5.07-6.27-5.07s-6.03 1.69-6.03 4.34c0 1.93 1.45 3.38 4.82 4.1l5.07 1.21c6.51 1.44 8.92 4.1 8.92 8.68 0 5.78-5.31 9.88-12.78 9.88-7.96 0-12.78-3.86-13.26-10.13h6.51c.48 3.38 2.89 5.07 6.75 5.07s6.27-1.69 6.27-4.34c0-2.17-1.21-3.38-4.58-4.1l-5.07-1.21c-6.02-1.44-8.91-4.33-8.91-9.16 0-5.54 4.82-9.4 12.29-9.4m17.6-7.95c0-2.17 1.68-3.86 3.85-3.86s3.86 1.69 3.86 3.86-1.69 3.85-3.86 3.85-3.85-1.68-3.85-3.85m.48 8.43h6.51v32.31h-6.51zm33.99 11.09c-.72-3.38-3.13-6.27-7.47-6.27-5.07 0-8.44 4.34-8.44 11.09 0 6.99 3.37 11.09 8.44 11.09 4.09 0 6.5-2.17 7.47-6.03H200c-.73 6.75-6.03 11.57-13.74 11.57-9.16 0-14.95-6.27-14.95-16.63 0-10.13 5.79-16.64 14.95-16.64 8.19 0 13.01 5.31 13.74 11.57zM25.95 8.71c-1.69 1.93-4.34 3.62-6.99 3.38-.48-2.89.96-5.79 2.41-7.48C23.06 2.45 25.95 1 28.36 1c.24 2.65-.72 5.54-2.41 7.71m2.41 3.86c1.45 0 5.78.48 8.68 4.82-.24.24-5.07 3.13-5.07 9.16 0 7.23 6.27 9.64 6.27 9.64 0 .24-.96 3.38-3.13 6.75-1.93 2.9-4.1 5.79-7.23 5.79-3.14 0-4.1-1.93-7.72-1.93-3.61 0-4.82 1.93-7.71 1.93-3.13 0-5.55-3.13-7.47-6.03-4.1-6.02-7.24-16.87-2.9-24.1 1.93-3.62 5.79-6.03 9.65-6.03 3.13 0 6.02 2.17 7.71 2.17s5.06-2.41 8.92-2.17" style="fill:currentColor"/></svg>`,
  spotify: `<svg version="1.2" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 162 50" width="162" height="50"><path d="M25.54 0c-13.81 0-25 11.19-25 25s11.19 25 25 25 25-11.19 25-25-11.19-25-25-25M37 36.06q-.16.26-.41.44-.25.19-.55.26t-.61.02q-.31-.04-.57-.21c-5.87-3.58-13.26-4.39-21.96-2.41q-.3.07-.61.02-.3-.05-.57-.22-.26-.16-.44-.41-.18-.26-.25-.56t-.02-.61q.06-.3.22-.56.17-.27.42-.45.25-.17.55-.24c9.53-2.18 17.7-1.24 24.29 2.78q.26.17.44.42.19.25.26.55t.02.61q-.05.3-.21.57m3.06-6.81c-.56.92-1.76 1.21-2.68.64-6.72-4.13-16.96-5.32-24.91-2.91q-.37.11-.76.07-.38-.04-.73-.22-.34-.18-.58-.48-.25-.3-.36-.67t-.08-.76q.04-.38.22-.72.19-.34.49-.59t.67-.36c9.08-2.76 20.36-1.42 28.08 3.32.92.57 1.21 1.77.64 2.68m.27-7.09c-8.06-4.78-21.36-5.22-29.05-2.89-1.23.38-2.54-.32-2.91-1.56q-.14-.44-.09-.91.04-.46.26-.87t.58-.7q.36-.3.8-.43c8.84-2.69 23.52-2.17 32.79 3.34q.4.24.68.61t.4.82q.11.45.04.91-.06.46-.3.86a2.33 2.33 0 0 1-3.2.82m28.23.92c-4.32-1.03-5.09-1.75-5.09-3.27 0-1.43 1.35-2.4 3.36-2.4 1.95 0 3.87.73 5.9 2.24q.09.07.21.05.03 0 .06-.01.02-.01.05-.02l.04-.04.04-.04 2.11-2.97q.03-.05.04-.1t.01-.11q-.01-.05-.04-.1-.03-.04-.07-.08c-2.41-1.93-5.12-2.87-8.29-2.87-4.66 0-7.91 2.8-7.91 6.8 0 4.29 2.8 5.81 7.66 6.98 4.13.96 4.83 1.75 4.83 3.18 0 1.58-1.41 2.56-3.68 2.56-2.52 0-4.58-.85-6.88-2.84q-.02-.02-.04-.03-.03-.02-.05-.02l-.06-.02h-.05q-.03 0-.06.01t-.05.02q-.03.01-.05.03l-.04.04-2.36 2.81q-.04.04-.05.1-.02.05-.02.1.01.06.03.11t.07.09c2.67 2.38 5.96 3.64 9.51 3.64 5.02 0 8.27-2.74 8.27-6.99.01-3.58-2.14-5.57-7.4-6.85m18.77-4.25c-2.18 0-3.96.85-5.44 2.61v-1.98a.28.28 0 0 0-.28-.28h-3.86q-.06 0-.11.02t-.09.06-.06.1q-.02.05-.02.1v21.98c0 .15.12.28.28.28h3.86q.06 0 .11-.02t.09-.06.06-.1q.02-.05.02-.1V34.5c1.48 1.65 3.26 2.46 5.44 2.46 4.05 0 8.14-3.11 8.14-9.07.01-5.95-4.09-9.06-8.14-9.06m3.65 9.06c0 3.03-1.87 5.15-4.55 5.15-2.64 0-4.63-2.21-4.63-5.15 0-2.93 1.99-5.14 4.63-5.14 2.63 0 4.55 2.16 4.55 5.14m14.99-9.06c-5.21 0-9.3 4.01-9.3 9.13 0 5.07 4.06 9.03 9.23 9.03 5.23 0 9.32-3.99 9.32-9.1 0-5.08-4.06-9.06-9.25-9.06m0 14.24c-2.78 0-4.86-2.23-4.86-5.18 0-2.96 2.01-5.11 4.79-5.11 2.79 0 4.89 2.22 4.89 5.18s-2.03 5.11-4.82 5.11m20.38-13.89h-4.26v-4.35c0-.16-.12-.28-.28-.28h-3.86q-.06 0-.11.02t-.09.06-.07.09q-.02.05-.02.11v4.35h-1.85q-.06 0-.11.02t-.09.06-.06.09q-.03.06-.03.11v3.32q0 .06.03.11.02.05.06.09t.09.07q.05.02.11.02h1.85v8.59c0 3.48 1.73 5.24 5.14 5.24 1.39 0 2.54-.29 3.62-.9q.03-.02.06-.05.03-.02.05-.06.02-.03.03-.07.01-.03 0-.07v-3.23q-.01-.04-.03-.07l-.04-.06-.06-.04q-.03-.02-.06-.03l-.08-.02q-.03 0-.07.01-.03.01-.06.03c-.75.37-1.47.54-2.27.54-1.24 0-1.8-.56-1.8-1.82v-7.99h4.26q.05 0 .1-.02.06-.02.1-.06.03-.04.06-.1.02-.05.02-.1v-3.33q0-.05-.02-.1-.02-.06-.06-.1t-.09-.06-.11-.02m14.82.02v-.54c0-1.57.6-2.27 1.95-2.27.81 0 1.46.16 2.18.4q.07.03.13.02.07-.02.13-.06.05-.04.08-.1t.03-.13v-3.25q0-.05-.01-.09-.02-.05-.04-.08-.03-.04-.07-.06-.03-.03-.08-.04c-.76-.23-1.74-.47-3.21-.47-3.57 0-5.46 2.01-5.46 5.82v.81h-1.86q-.05 0-.1.03-.06.02-.1.06t-.06.09-.02.11v3.34c0 .15.13.28.28.28h1.86v13.26c0 .15.13.28.29.28h3.86c.16 0 .28-.13.28-.28V23.07h3.61l5.53 13.26c-.63 1.39-1.24 1.66-2.09 1.66q-1.02 0-2.13-.6-.02-.01-.05-.02t-.06-.01q-.03-.01-.06 0-.02 0-.05.01t-.05.02q-.03.02-.05.04l-.04.04q-.02.02-.03.05l-1.31 2.87q-.02.05-.03.11 0 .05.02.1t.05.09q.04.05.08.07c1.37.74 2.6 1.06 4.13 1.06 2.85 0 4.43-1.33 5.82-4.91l6.71-17.33q.01-.03.01-.06.01-.04 0-.07 0-.04-.01-.07t-.03-.06-.05-.05q-.02-.02-.05-.04-.03-.01-.07-.02-.03-.01-.06-.01h-4.03q-.04 0-.09.01-.04.01-.07.04-.04.03-.07.06l-.04.08-4.12 11.77-4.51-11.78q-.02-.04-.05-.07-.02-.04-.06-.06-.03-.03-.07-.04t-.09-.01zm-8.59-.02h-3.87q-.05 0-.11.02-.05.02-.09.06t-.06.1q-.02.05-.02.1v16.87c0 .15.13.28.28.28h3.87c.15 0 .28-.13.28-.28V19.47q0-.06-.02-.11-.02-.06-.06-.1t-.09-.06q-.06-.02-.11-.02m-1.91-7.68c-1.53 0-2.78 1.24-2.78 2.77q0 .55.21 1.06.22.51.61.9t.9.61q.51.21 1.06.21c1.53 0 2.77-1.24 2.77-2.78q0-.55-.21-1.06-.22-.51-.6-.9-.39-.38-.9-.6-.51-.21-1.06-.21" style="fill:currentColor"/></svg>`,
  youtubemusic: `<svg version="1.2" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 165 50" width="165" height="50" style="fill:currentColor"><path d="M25.41 0C11.38 0 0 11.19 0 25s11.38 25 25.41 25c14.04 0 25.42-11.19 25.42-25 0-13.8-11.38-25-25.42-25m0 41.35a16.35 16.35 0 0 1-15.09-10.1 16.33 16.33 0 0 1 3.55-17.81c4.67-4.67 11.7-6.07 17.81-3.54a16.34 16.34 0 0 1 10.08 15.11c0 2.14-.42 4.27-1.24 6.25s-2.03 3.79-3.54 5.3a16.3 16.3 0 0 1-5.31 3.54c-1.98.83-4.1 1.25-6.25 1.25z"/><path d="M25.52 11.22c-5.58 0-10.61 3.36-12.75 8.51a13.81 13.81 0 0 0 2.99 15.03c3.95 3.94 9.88 5.12 15.03 2.99 5.16-2.14 8.52-7.17 8.52-12.74 0-1.81-.36-3.61-1.05-5.28-.7-1.67-1.71-3.19-2.99-4.48-1.28-1.28-2.8-2.29-4.48-2.98-1.67-.7-3.46-1.05-5.27-1.05M20.21 32.3V17.71L33.54 25zm57.71-12.29c-1.25 6.04-2.09 13.12-2.5 16.24h-.41c-.42-3.12-1.26-10.2-2.51-16.04L69.38 5.63H60V45h5.84V12.5l.62 3.13L72.5 45h5.84l5.83-29.37.42-3.13v32.3h5.83V5.63h-9.58c.21 0-2.92 14.38-2.92 14.38m28.33 18.95q-.21.4-.52.74t-.69.58q-.38.25-.82.39-.43.14-.88.17c-1.25 0-1.88-1.04-1.88-3.55V16.25H94.8V37.5c0 5.21 1.87 7.71 5.83 7.71 2.71 0 4.79-1.25 6.46-3.96h.21l.62 3.55h5.21V16.25h-6.88zm19.59-11.46c-2.09-1.45-3.54-2.5-3.54-4.79q0-2.5 2.49-2.5c1.88 0 2.51 1.25 2.51 5.62l5.62-.2c.42-6.88-1.87-9.79-8.13-9.79-5.62 0-8.53 2.5-8.53 7.5 0 4.58 2.29 6.66 6.04 9.58 3.33 2.5 5.2 3.75 5.2 5.84 0 1.45-1.04 2.49-2.71 2.49-2.08 0-3.12-1.87-2.91-5h-5.62c-.84 6.04 1.66 9.38 8.12 9.38 5.83 0 8.75-2.5 8.75-7.71.41-4.79-2.08-6.67-7.29-10.42m11.25-11.25h6.46V44.8h-6.46zm3.33-11.46c-2.5 0-3.54.83-3.54 3.96 0 3.12 1.25 3.96 3.54 3.96 2.5 0 3.54-.84 3.54-3.96 0-2.92-1.04-3.96-3.54-3.96M165 34.58l-5.83-.21c0 5-.62 6.67-2.5 6.67-1.87 0-2.29-1.88-2.29-7.71V27.7c0-5.83.42-7.49 2.29-7.49 1.88 0 2.29 1.66 2.29 7.08l5.84-.42c.41-4.37-.21-7.5-1.88-9.16-1.25-1.25-3.33-1.88-6.04-1.88-6.46 0-9.17 3.34-9.17 12.92v3.95c0 9.8 2.29 12.93 8.96 12.93 2.71 0 4.79-.63 6.04-1.88 1.67-1.88 2.29-4.79 2.29-9.17"/></svg>`,
  deezer: `<svg version="1.2" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 50" width="180" height="50"><path fill-rule="evenodd" d="M101.96 31.92H85.68V12.18h16.28v5.33h-8.6v2.28h8.08v4.36h-8.08v2.43h8.6zm18.12 0H103.8V12.19h16.28v5.33h-8.6v2.28h8.08v4.36h-8.08v2.43h8.6zm50.38 0q-1.24-3.85-3.8-8.17v8.17h-7.7V12.18h10.78c5.23 0 8.55 1.69 8.55 5.28 0 2.36-1.46 3.9-3.9 4.61 2.09 3.61 3.63 6.83 4.75 9.85zM169.32 21c1.14 0 1.78-.62 1.78-1.74 0-1.14-.64-1.74-1.78-1.74h-2.66V21zM157.1 31.92h-16.28V12.18h16.28v5.34h-8.61v2.28h8.09v4.36h-8.09v2.43h8.61zm-35.19-19.74h17.33v5.33c-3.94 3.27-6.74 6.16-8.74 9.07h8.74v5.34h-17.49v-5.34c2.1-3.32 4.81-6.37 8.11-9.07h-7.95zm-57.8 0h9.91c6.14 0 10.47 4.07 10.47 9.87s-4.33 9.87-10.47 9.87h-9.91zm7.7 14.42h1.8c1.93 0 2.95-1.29 2.95-4.55 0-3.25-1.02-4.54-2.95-4.54h-1.8zM42.45 7.63c.47-2.68 1.15-4.36 1.89-4.36h.01c1.4 0 2.54 5.84 2.54 13.07 0 7.21-1.14 13.07-2.55 13.07-.57 0-1.1-1-1.53-2.66-.68 6.09-2.08 10.29-3.71 10.29-1.25 0-2.38-2.52-3.14-6.49-.52 7.54-1.81 12.9-3.34 12.9-.95 0-1.82-2.12-2.46-5.57-.78 7.13-2.57 12.13-4.66 12.13s-3.87-5-4.65-12.13c-.63 3.45-1.51 5.57-2.47 5.57-1.53 0-2.82-5.36-3.34-12.9-.75 3.97-1.88 6.49-3.14 6.49-1.63 0-3.03-4.19-3.7-10.29-.43 1.66-.97 2.66-1.54 2.66-1.41 0-2.55-5.86-2.55-13.07 0-7.23 1.14-13.07 2.55-13.07.76 0 1.42 1.69 1.89 4.36C9.3 3.01 10.52.01 11.9.01c1.63 0 3.05 4.25 3.72 10.42.65-4.49 1.65-7.36 2.76-7.36 1.56 0 2.89 5.63 3.38 13.49.92-4.03 2.26-6.55 3.74-6.55 1.49 0 2.82 2.52 3.75 6.55.49-7.86 1.81-13.49 3.37-13.49 1.12 0 2.11 2.87 2.77 7.36C36.06 4.26 37.47.01 39.11.01c1.37 0 2.6 3 3.34 7.62M1.92 20.89c-.8 0-1.44-2.61-1.44-5.84s.64-5.84 1.44-5.84 1.45 2.61 1.45 5.84-.65 5.84-1.45 5.84m47.16 0c-.8 0-1.45-2.61-1.45-5.84s.65-5.84 1.45-5.84 1.44 2.61 1.44 5.84-.64 5.84-1.44 5.84" style="fill:currentColor"/></svg>`,
  none: "",
};

const lastValidResults = new Map();
const sessionTrackPreviews = new Map();
const cachedAudioObjectUrls = new Map();
const cachedCoverPalettes = new Map();
const EXPORT_UNLOCK_DELAY_MS = 300;
let currentWrappedData = null;
let customArtistImage = null;
let exportUnlockTimer = null;
let activeEnrichAbort = null;
let activeUsername = "";
let preparedRecap = null;
let openExportSettingsModal = null;

function waitDelay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isIntroSkippedForever() {
  try {
    return localStorage.getItem(SKIP_INTRO_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function markIntroSkippedForever() {
  try {
    localStorage.setItem(SKIP_INTRO_STORAGE_KEY, "1");
  } catch {
  }
}

function getTrackLookupKey(title, artist) {
  return `${String(title || "").toLowerCase().trim()}::${String(artist || "").toLowerCase().trim()}`;
}

function getWrappedCacheKey(username, year) {
  return `wrapped:v3:${username.toLowerCase()}:${WRAPPED_RANGE}:${year}`;
}

function formatListenBrainzError(err, username) {
  if (err?.status === 404) {
    return `User "${username}" not found on ListenBrainz.`;
  }
  if (err?.status === 429) {
    return "ListenBrainz rate limit reached. Try again shortly.";
  }
  if (err?.code === "TIMEOUT") {
    return "ListenBrainz request timed out. Please try again.";
  }
  if (Number.isFinite(err?.status)) {
    return `ListenBrainz returned HTTP ${err.status}. Please try again.`;
  }
  return "Unable to reach ListenBrainz. Please try again.";
}

function setActionButtonsLocked(locked) {
  clearTimeout(exportUnlockTimer);
  exportUnlockTimer = null;
  const exportBtn = document.getElementById("export-wrapped-btn");
  const playBtn = document.getElementById("play-wrapped-btn");
  if (exportBtn) exportBtn.disabled = locked;
  if (playBtn) playBtn.disabled = locked;
}

function scheduleActionButtonsUnlock(wrappedRecord) {
  clearTimeout(exportUnlockTimer);
  exportUnlockTimer = null;
  const hasContent = Boolean(
    wrappedRecord &&
      ((wrappedRecord.artists && wrappedRecord.artists.length > 0) ||
        (wrappedRecord.tracks && wrappedRecord.tracks.length > 0) ||
        (wrappedRecord.albums && wrappedRecord.albums.length > 0))
  );
  if (!hasContent) {
    setActionButtonsLocked(true);
    return;
  }
  exportUnlockTimer = setTimeout(() => {
    if (currentWrappedData === wrappedRecord) {
      const exportBtn = document.getElementById("export-wrapped-btn");
      const playBtn = document.getElementById("play-wrapped-btn");
      if (exportBtn) exportBtn.disabled = false;
      if (playBtn) playBtn.disabled = false;
    }
  }, EXPORT_UNLOCK_DELAY_MS);
}

function updateLoadingProgress({
  visible,
  current = 1,
  total = 0,
  label = "Fetching listens",
  text = "",
  showBar = true,
  showRetry = false,
}) {
  const statusEl = document.getElementById("wrappedFetchStatus");
  const retryBtn = document.getElementById("wrappedRetryBtn");
  const progressEl = document.getElementById("wrappedBannerProgress");
  const barEl = document.getElementById("wrappedBannerBar");

  if (statusEl) {
    statusEl.classList.toggle("is-visible", Boolean(visible));
    statusEl.setAttribute("aria-hidden", String(!visible));
    if (!visible) {
      statusEl.textContent = "";
    } else if (text) {
      statusEl.textContent = text;
    } else if (total > 0) {
      statusEl.textContent = `${label} ${current}/${total}`;
    } else {
      statusEl.textContent = `${label} (page ${current})`;
    }
  }
  if (retryBtn) {
    retryBtn.hidden = !showRetry;
  }
  if (progressEl) {
    progressEl.classList.toggle("is-visible", Boolean(visible && showBar));
  }
  if (barEl) {
    const pct = visible && showBar && total > 0
      ? Math.max(0, Math.min(100, (current / total) * 100))
      : 0;
    barEl.style.width = `${pct}%`;
  }
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString("en-US");
}

function truncateWithEllipsis(str, maxLength = 22) {
  if (!str) return "";
  const s = String(str).trim();
  if (s.length <= maxLength) return s;
  return `${s.slice(0, maxLength).trimEnd()}...`;
}

function cleanReportTitle(str) {
  if (!str) return "";
  const cleaned = String(str).replace(/\s*\([^)]*\)/g, "").trim();
  return cleaned || String(str).trim();
}

function getYearWindow() {
  const now = new Date();
  const year = now.getFullYear();
  const startDate = new Date(year, 0, 1);
  const startTs = Math.floor(startDate.getTime() / 1000);
  const endTs = Math.floor(now.getTime() / 1000);
  const elapsedDays = Math.max(1, Math.ceil((endTs - startTs) / 86400));
  return {
    year,
    startTs,
    endTs,
    elapsedDays,
    storyHeading: `${year} WRAPPED`,
  };
}

async function estimateYearPages(username, signal) {
  try {
    const activityRes = await listenbrainz.getUserListeningActivity(username, {
      range: WRAPPED_RANGE,
      signal,
    });
    const buckets = activityRes?.payload?.listening_activity || [];
    const total = buckets.reduce((sum, bucket) => sum + Number(bucket?.listen_count || 0), 0);
    if (total > 0) {
      return Math.max(1, Math.min(MAX_WRAPPED_PAGES, Math.ceil(total / LISTENS_PAGE_SIZE)));
    }
  } catch (err) {
    if (err?.status === 404 || signal?.aborted) throw err;
  }
  return 0;
}

async function fetchYearListens(
  username,
  startTs,
  endTs,
  {
    knownTotal = 0,
    maxPages = MAX_WRAPPED_PAGES,
    startPage = 1,
    startCursorMaxTs = endTs,
    initialCollected = null,
    initialSeen = null,
    onProgress,
    signal,
  } = {}
) {
  const collected = initialCollected ? [...initialCollected] : [];
  const seen = initialSeen ? new Set(initialSeen) : new Set();
  let cursorMaxTs = startCursorMaxTs;
  let totalPages = knownTotal > 0
    ? Math.max(1, Math.min(MAX_WRAPPED_PAGES, Math.ceil(knownTotal / LISTENS_PAGE_SIZE)))
    : await estimateYearPages(username, signal);
  let completed = false;
  const lastAllowedPage = Math.min(MAX_WRAPPED_PAGES, startPage + maxPages - 1);

  for (let page = startPage; page <= lastAllowedPage; page++) {
    if (totalPages > 0 && page > totalPages) totalPages = page;
    onProgress?.(page, totalPages);

    const response = await listenbrainz.getUserListens(username, {
      maxTs: cursorMaxTs,
      count: LISTENS_PAGE_SIZE,
      signal,
    });
    const batch = response?.payload?.listens || [];
    if (!batch.length) {
      completed = true;
      break;
    }

    for (const listen of batch) {
      const ts = Number(listen?.listened_at);
      if (!Number.isFinite(ts) || ts >= endTs || ts < startTs) continue;
      const trackName = listen?.track_metadata?.track_name || "";
      const artistName = listen?.track_metadata?.artist_name || "";
      const dedupeKey = `${ts}:${trackName}:${artistName}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      collected.push(listen);
    }

    const oldestTs = Number(batch[batch.length - 1]?.listened_at);
    if (!Number.isFinite(oldestTs) || oldestTs <= startTs || batch.length < LISTENS_PAGE_SIZE || oldestTs >= cursorMaxTs) {
      completed = true;
      onProgress?.(page, page);
      break;
    }
    cursorMaxTs = oldestTs;
  }

  return {
    listens: collected,
    completed,
    nextCursorMaxTs: cursorMaxTs,
    nextPage: lastAllowedPage + 1,
    seen,
  };
}

function getListenDurationMs(listen) {
  const info = listen?.track_metadata?.additional_info;
  const durationMs = Number(info?.duration_ms);
  if (Number.isFinite(durationMs) && durationMs > 0) {
    return durationMs;
  }
  const durationSec = Number(info?.duration);
  if (Number.isFinite(durationSec) && durationSec > 0) {
    return durationSec * 1000;
  }
  return FALLBACK_DURATION_MS;
}

function sortAndSliceTop(map, limit = 10) {
  return Array.from(map.values())
    .sort((a, b) => b.plays - a.plays || a.title.localeCompare(b.title))
    .slice(0, limit);
}

function getLocalDayIndex(timestampSec) {
  const d = new Date(timestampSec * 1000);
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
}

function getLongestConsecutiveDays(daySet) {
  if (!daySet || !daySet.size) return 0;
  const sorted = Array.from(daySet).sort((a, b) => a - b);
  let longest = 1;
  let current = 1;
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === sorted[i - 1] + 1) {
      current += 1;
      if (current > longest) longest = current;
    } else {
      current = 1;
    }
  }
  return longest;
}

function resolveListeningClub(hourBuckets) {
  const entries = [
    { name: "Night Owl Club", count: hourBuckets.night },
    { name: "Early Bird Club", count: hourBuckets.morning },
    { name: "Daytime Club", count: hourBuckets.afternoon },
    { name: "Sunset Club", count: hourBuckets.evening },
  ];
  entries.sort((a, b) => b.count - a.count);
  return entries[0].count > 0 ? entries[0].name : "Listener Club";
}

function getPreferredReleaseName(releasesMap) {
  let preferredRelease = "";
  let bestCount = 0;
  for (const [rel, count] of releasesMap.entries()) {
    if (count > bestCount) {
      bestCount = count;
      preferredRelease = rel;
    }
  }
  return preferredRelease;
}

function aggregateListens(listens, elapsedDays) {
  const artistMap = new Map();
  const trackMap = new Map();
  const albumMap = new Map();
  const hourBuckets = { night: 0, morning: 0, afternoon: 0, evening: 0 };
  let totalDurationMs = 0;

  for (const listen of listens) {
    totalDurationMs += getListenDurationMs(listen);

    const ts = Number(listen?.listened_at);
    const dayIndex = Number.isFinite(ts) ? getLocalDayIndex(ts) : null;
    if (Number.isFinite(ts)) {
      const hour = new Date(ts * 1000).getHours();
      if (hour >= 5 && hour < 12) hourBuckets.morning += 1;
      else if (hour >= 12 && hour < 18) hourBuckets.afternoon += 1;
      else if (hour >= 18 && hour < 22) hourBuckets.evening += 1;
      else hourBuckets.night += 1;
    }

    const meta = listen?.track_metadata || {};
    const artistName = (meta.artist_name || "Unknown Artist").trim();
    const trackName = (meta.track_name || "").trim();
    const releaseName = (meta.release_name || "").trim();
    const mapping = meta.mbid_mapping || {};

    if (artistName) {
      const key = artistName.toLowerCase();
      const existing = artistMap.get(key);
      if (existing) {
        existing.plays += 1;
      } else {
        artistMap.set(key, { title: artistName, subtitle: "", plays: 1, cover: "" });
      }
    }

    if (trackName) {
      const key = `${trackName.toLowerCase()}::${artistName.toLowerCase()}`;
      const existing = trackMap.get(key);
      if (existing) {
        existing.plays += 1;
        if (dayIndex !== null) existing.days.add(dayIndex);
        if (!existing.recordingMbid && mapping.recording_mbid) {
          existing.recordingMbid = mapping.recording_mbid;
        }
        if (releaseName) {
          existing.releases.set(releaseName, (existing.releases.get(releaseName) || 0) + 1);
        }
      } else {
        const releases = new Map();
        const days = new Set();
        if (dayIndex !== null) days.add(dayIndex);
        if (releaseName) releases.set(releaseName, 1);
        trackMap.set(key, {
          title: trackName,
          subtitle: artistName,
          plays: 1,
          days,
          releases,
          recordingMbid: mapping.recording_mbid || "",
          caaReleaseMbid: mapping.caa_release_mbid || "",
          caaId: mapping.caa_id || "",
          cover: "",
        });
      }
    }

    if (releaseName) {
      const key = `${releaseName.toLowerCase()}::${artistName.toLowerCase()}`;
      const existing = albumMap.get(key);
      if (existing) {
        existing.plays += 1;
      } else {
        albumMap.set(key, {
          title: releaseName,
          subtitle: artistName,
          plays: 1,
          caaReleaseMbid: mapping.caa_release_mbid || "",
          caaId: mapping.caa_id || "",
          cover: "",
        });
      }
    }
  }

  let obsession = null;
  for (const track of trackMap.values()) {
    const streak = getLongestConsecutiveDays(track.days);
    if (
      streak > 0 &&
      (!obsession ||
        streak > obsession.days ||
        (streak === obsession.days && track.plays > obsession.plays))
    ) {
      obsession = {
        days: streak,
        plays: track.plays,
        title: track.title,
        artist: track.subtitle,
        releaseName: getPreferredReleaseName(track.releases),
        caaReleaseMbid: track.caaReleaseMbid,
        caaId: track.caaId,
      };
    }
  }

  const totalListens = listens.length;
  const totalMinutes = Math.round(totalDurationMs / 60000);
  const dailyAvg = Math.round(totalListens / Math.max(1, elapsedDays));

  const topTracks = sortAndSliceTop(trackMap, 10).map((item) => ({
    title: item.title,
    subtitle: item.subtitle,
    plays: item.plays,
    releaseName: getPreferredReleaseName(item.releases),
    recordingMbid: item.recordingMbid,
    caaReleaseMbid: item.caaReleaseMbid,
    caaId: item.caaId,
    cover: item.cover,
  }));

  const topRecordingMbids = sortAndSliceTop(trackMap, 35)
    .filter((item) => item.recordingMbid)
    .slice(0, 25)
    .map((item) => ({ mbid: item.recordingMbid, plays: item.plays }));

  return {
    totalListens,
    totalMinutes,
    dailyAvg,
    club: resolveListeningClub(hourBuckets),
    obsession,
    artists: sortAndSliceTop(artistMap, 10),
    tracks: topTracks,
    albums: sortAndSliceTop(albumMap, 10),
    topRecordingMbids,
  };
}

function attachImageFadeIn(imgEl, onReveal) {
  if (!imgEl) return;
  imgEl.classList.remove("is-loaded");
  const reveal = () => {
    imgEl.classList.add("is-loaded");
    onReveal?.();
  };
  imgEl.addEventListener("load", reveal, { once: true });
  imgEl.addEventListener("error", () => {
    imgEl.style.display = "none";
    onReveal?.();
  }, { once: true });
  if (imgEl.complete && imgEl.naturalWidth > 0) {
    requestAnimationFrame(reveal);
  }
}

function renderEmpty(container, message) {
  container.innerHTML = `<div class="chart-item"><span class="chart-row-sub">${escapeHtml(message)}</span></div>`;
}

function renderWrappedList(container, items, { allowImageUpload = false } = {}) {
  if (!items.length) {
    renderEmpty(container, "No listens recorded for this year.");
    return;
  }

  const [first, ...rest] = items;
  const effectiveCover = allowImageUpload ? (customArtistImage || first.cover) : first.cover;
  const top1Sub = first.subtitle ? `${first.subtitle} · ${formatNumber(first.plays)}` : formatNumber(first.plays);
  const uploadActionsHtml = allowImageUpload
    ? `
      <div class="top1-upload-actions">
        ${customArtistImage ? `<button type="button" class="top1-action-btn" id="artistResetBtn" aria-label="Reset custom image" title="Reset image"><animate-icons name="x" size="16"></animate-icons></button>` : ""}
        <button type="button" class="top1-action-btn" id="artistUploadBtn" aria-label="Upload custom artist image" title="Upload custom image">
          <animate-icons name="image-plus" size="17"></animate-icons>
        </button>
      </div>
    `
    : "";

  const top1Html = `
    <div class="chart-item top-1">
      ${effectiveCover ? `<img class="top1-image" src="${escapeHtml(effectiveCover)}" alt="" crossorigin="anonymous" />` : ""}
      ${uploadActionsHtml}
      <div class="text-content">
        <span>${escapeHtml(first.title)}</span>
        <span>${escapeHtml(top1Sub)}</span>
      </div>
    </div>
  `;

  const restHtml = rest
    .map((item, idx) => {
      const rank = idx + 2;
      const subHtml = item.subtitle ? `<span class="chart-row-sub">${escapeHtml(item.subtitle)}</span>` : "";
      return `
        <div class="chart-item">
          <span class="chart-rank">#${rank}</span>
          <div class="chart-row-text">
            <span class="chart-row-title">${escapeHtml(item.title)}</span>
            ${subHtml}
          </div>
          <span class="chart-row-plays">${formatNumber(item.plays)}</span>
        </div>
      `;
    })
    .join("");

  container.innerHTML = top1Html + restHtml;
  const top1Img = container.querySelector(".top1-image");
  if (top1Img) {
    attachImageFadeIn(top1Img);
  }

  if (allowImageUpload) {
    const uploadInput = document.getElementById("artistImageUploadInput");
    document.getElementById("artistUploadBtn")?.addEventListener("click", () => {
      if (uploadInput) {
        uploadInput.value = "";
        uploadInput.click();
      }
    });
    document.getElementById("artistResetBtn")?.addEventListener("click", () => {
      customArtistImage = null;
      preparedRecap = null;
      if (currentWrappedData) applyWrappedToDom(currentWrappedData);
    });
  }
}

function normalizeMatch(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

function pickBestAlbumMatch(items, targetTitle) {
  if (!items.length) return null;
  const target = normalizeMatch(targetTitle);
  return (
    items.find((al) => normalizeMatch(al.title) === target) ||
    items.find((al) => normalizeMatch(al.title).includes(target) || target.includes(normalizeMatch(al.title))) ||
    items[0]
  );
}

async function resolveAlbumCover(albumTitle, artistName, caaReleaseMbid, caaId) {
  try {
    const query = `${albumTitle} ${artistName}`.trim();
    const res = await deezer.search("album", query, 8);
    const chosen = pickBestAlbumMatch(res?.data || [], albumTitle);
    const cover = chosen?.cover_xl || chosen?.cover_big || chosen?.cover_medium || "";
    if (cover) return cover;
  } catch {
  }

  if (caaReleaseMbid && caaId) {
    return `https://coverartarchive.org/release/${caaReleaseMbid}/${caaId}-500.jpg`;
  }
  return "";
}

async function resolveTrackCover(topTrack) {
  const { title, subtitle, releaseName, caaReleaseMbid, caaId } = topTrack;
  const lookupKey = getTrackLookupKey(title, subtitle);

  if (releaseName) {
    try {
      const trackRes = await deezer.search("track", `${title} ${subtitle}`, 10);
      const trackItems = trackRes?.data || [];
      const previewSource = trackItems.find((entry) => entry?.preview);
      if (previewSource?.preview) {
        sessionTrackPreviews.set(lookupKey, previewSource.preview);
      }
      const targetAlbum = normalizeMatch(releaseName);
      const albumMatchedTrack = trackItems.find((t) => {
        const alb = normalizeMatch(t.album?.title);
        return alb && (alb === targetAlbum || alb.includes(targetAlbum) || targetAlbum.includes(alb));
      });
      if (albumMatchedTrack) {
        if (albumMatchedTrack.preview) {
          sessionTrackPreviews.set(lookupKey, albumMatchedTrack.preview);
        }
        const cover = albumMatchedTrack.album?.cover_xl || albumMatchedTrack.album?.cover_big || albumMatchedTrack.album?.cover_medium || "";
        if (cover) return cover;
      }

      const albumCover = await resolveAlbumCover(releaseName, subtitle, "", "");
      if (albumCover) return albumCover;
    } catch {
    }
  }

  if (caaReleaseMbid && caaId) {
    return `https://coverartarchive.org/release/${caaReleaseMbid}/${caaId}-500.jpg`;
  }

  try {
    const res = await deezer.search("track", `${title} ${subtitle}`, 5);
    const trackItems = res?.data || [];
    const first = trackItems[0];
    const previewItem = trackItems.find((entry) => entry?.preview);
    if (previewItem?.preview) {
      sessionTrackPreviews.set(lookupKey, previewItem.preview);
    }
    return first?.album?.cover_xl || first?.album?.cover_big || first?.album?.cover_medium || "";
  } catch {
    return "";
  }
}

async function resolveTrackPreviewUrl(title, artist) {
  if (!title) return "";
  const lookupKey = getTrackLookupKey(title, artist);
  const existing = sessionTrackPreviews.get(lookupKey);
  if (existing) return existing;

  try {
    const res = await deezer.search("track", `${title} ${artist || ""}`.trim(), 6);
    const trackResults = res?.data || [];
    const targetTitle = normalizeMatch(title);
    const targetArtist = normalizeMatch(artist);
    const exactMatch = trackResults.find(
      (candidate) =>
        candidate?.preview &&
        normalizeMatch(candidate.title) === targetTitle &&
        (!targetArtist || normalizeMatch(candidate.artist?.name).includes(targetArtist))
    );
    const fallbackMatch = trackResults.find((candidate) => candidate?.preview);
    const previewUrl = exactMatch?.preview || fallbackMatch?.preview || "";
    if (previewUrl) {
      sessionTrackPreviews.set(lookupKey, previewUrl);
    }
    return previewUrl;
  } catch {
    return "";
  }
}

async function resolveArtistPreviewUrl(artistName) {
  if (!artistName) return "";
  const lookupKey = `artist::${artistName.toLowerCase().trim()}`;
  const existing = sessionTrackPreviews.get(lookupKey);
  if (existing) return existing;

  try {
    const res = await deezer.search("track", artistName, 6);
    const trackResults = res?.data || [];
    const targetArtist = normalizeMatch(artistName);
    const artistMatch = trackResults.find(
      (candidate) => candidate?.preview && normalizeMatch(candidate.artist?.name) === targetArtist
    );
    const fallbackMatch = trackResults.find((candidate) => candidate?.preview);
    const previewUrl = artistMatch?.preview || fallbackMatch?.preview || "";
    if (previewUrl) {
      sessionTrackPreviews.set(lookupKey, previewUrl);
    }
    return previewUrl;
  } catch {
    return "";
  }
}

async function resolveArtistCover(artistName) {
  try {
    const res = await deezer.search("artist", artistName, 5);
    const items = res?.data || [];
    const target = artistName.toLowerCase().trim();
    const chosen = items.find((a) => a.name?.toLowerCase().trim() === target) || items[0];
    return chosen?.picture_xl || chosen?.picture_big || chosen?.picture_medium || "";
  } catch {
    return "";
  }
}

async function resolveVibe(topTrack, topAlbum) {
  try {
    const query = topAlbum
      ? `${topAlbum.title} ${topAlbum.subtitle}`.trim()
      : topTrack
        ? `${topTrack.title} ${topTrack.subtitle}`.trim()
        : "";
    if (!query) return "Eclectic";
    const res = await deezer.search("album", query, 1);
    const albumId = res?.data?.[0]?.id;
    if (!albumId) return "Eclectic";
    const detail = await deezer.getAlbum(albumId);
    return detail?.genres?.data?.[0]?.name || "Eclectic";
  } catch {
    return "Eclectic";
  }
}

function resolveClubFromDailyActivity(dailyActivity) {
  if (!dailyActivity || typeof dailyActivity !== "object") return "Listener Club";
  const tzOffsetHours = -Math.round(new Date().getTimezoneOffset() / 60);
  const hourBuckets = { night: 0, morning: 0, afternoon: 0, evening: 0 };

  for (const entries of Object.values(dailyActivity)) {
    if (!Array.isArray(entries)) continue;
    for (const entry of entries) {
      const utcHour = Number(entry?.hour);
      const count = Number(entry?.listen_count || 0);
      if (!Number.isFinite(utcHour) || count <= 0) continue;
      const localHour = ((utcHour + tzOffsetHours) % 24 + 24) % 24;
      if (localHour >= 5 && localHour < 12) hourBuckets.morning += count;
      else if (localHour >= 12 && localHour < 18) hourBuckets.afternoon += count;
      else if (localHour >= 18 && localHour < 22) hourBuckets.evening += count;
      else hourBuckets.night += count;
    }
  }

  return resolveListeningClub(hourBuckets);
}

async function fetchStatsSnapshot(username, windowInfo, onProgressStep) {
  onProgressStep?.("Fetching top artists", 0.14);
  updateLoadingProgress({ visible: true, current: 1, total: 4, label: "Loading stats" });
  const artistsRes = await listenbrainz.getUserStatsArtists(username, { range: WRAPPED_RANGE, count: 10 });

  onProgressStep?.("Fetching top tracks", 0.22);
  updateLoadingProgress({ visible: true, current: 2, total: 4, label: "Loading stats" });
  const recordingsRes = await listenbrainz.getUserStatsRecordings(username, { range: WRAPPED_RANGE, count: 25 });

  onProgressStep?.("Fetching top albums", 0.3);
  updateLoadingProgress({ visible: true, current: 3, total: 4, label: "Loading stats" });
  const releasesRes = await listenbrainz.getUserStatsReleases(username, { range: WRAPPED_RANGE, count: 10 });

  onProgressStep?.("Fetching listening activity", 0.36);
  updateLoadingProgress({ visible: true, current: 4, total: 4, label: "Loading stats" });
  const activityRes = await listenbrainz.getUserListeningActivity(username, { range: WRAPPED_RANGE });

  const artists = (artistsRes?.payload?.artists || [])
    .filter((item) => item?.artist_name)
    .map((item) => ({
      title: item.artist_name.trim(),
      subtitle: "",
      plays: Number(item.listen_count || 0),
      cover: "",
    }));

  const rawRecordings = (recordingsRes?.payload?.recordings || []).filter(
    (item) => item?.track_name || item?.recording_name
  );
  const tracks = rawRecordings.slice(0, 10).map((item) => ({
    title: (item.track_name || item.recording_name).trim(),
    subtitle: (item.artist_name || "Unknown Artist").trim(),
    plays: Number(item.listen_count || 0),
    releaseName: (item.release_name || "").trim(),
    recordingMbid: item.recording_mbid || "",
    caaReleaseMbid: item.caa_release_mbid || "",
    caaId: item.caa_id || "",
    cover: "",
  }));

  const albums = (releasesRes?.payload?.releases || [])
    .filter((item) => item?.release_name)
    .map((item) => ({
      title: item.release_name.trim(),
      subtitle: (item.artist_name || "Unknown Artist").trim(),
      plays: Number(item.listen_count || 0),
      caaReleaseMbid: item.caa_release_mbid || "",
      caaId: item.caa_id || "",
      cover: "",
    }));

  if (!artists.length && !tracks.length && !albums.length) {
    return null;
  }

  let club = "Listener Club";
  try {
    const dailyRes = await listenbrainz.getUserDailyActivity(username, { range: WRAPPED_RANGE });
    club = resolveClubFromDailyActivity(dailyRes?.payload?.daily_activity);
  } catch (err) {
    if (err?.status === 404) throw err;
  }

  const buckets = activityRes?.payload?.listening_activity || [];
  const activityTotal = buckets.reduce((sum, bucket) => sum + Number(bucket?.listen_count || 0), 0);
  const artistTotal = artists.reduce((sum, item) => sum + item.plays, 0);
  const trackTotal = rawRecordings.reduce((sum, item) => sum + Number(item.listen_count || 0), 0);
  const albumTotal = albums.reduce((sum, item) => sum + item.plays, 0);
  const totalListens = activityTotal || Math.max(artistTotal, trackTotal, albumTotal);
  const totalMinutes = Math.round((totalListens * FALLBACK_DURATION_MS) / 60000);
  const dailyAvg = Math.round(totalListens / Math.max(1, windowInfo.elapsedDays));

  const topRecordingMbids = rawRecordings
    .filter((item) => item.recording_mbid)
    .slice(0, 25)
    .map((item) => ({ mbid: item.recording_mbid, plays: Number(item.listen_count || 1) }));

  return {
    totalListens,
    totalMinutes,
    dailyAvg,
    club,
    obsession: null,
    artists,
    tracks,
    albums,
    topRecordingMbids,
    isEnriched: false,
  };
}

async function resolveTopCoversAndVibe(artists, tracks, albums) {
  const [artistCover, trackCover, albumCover, vibe] = await Promise.all([
    artists[0] ? resolveArtistCover(artists[0].title) : Promise.resolve(""),
    tracks[0] ? resolveTrackCover(tracks[0]) : Promise.resolve(""),
    albums[0]
      ? resolveAlbumCover(albums[0].title, albums[0].subtitle, albums[0].caaReleaseMbid, albums[0].caaId)
      : Promise.resolve(""),
    resolveVibe(tracks[0], albums[0]),
  ]);

  if (artists[0]) artists[0].cover = artistCover;
  if (tracks[0]) tracks[0].cover = trackCover;
  if (albums[0]) albums[0].cover = albumCover;

  return { artistCover, trackCover, albumCover, vibe };
}

function buildWrappedPayload(windowInfo, aggregated, covers) {
  const { artists, tracks, albums } = aggregated;
  const obsession = aggregated.obsession;
  const obsessionMatchesTopTrack =
    obsession &&
    tracks[0] &&
    obsession.title.toLowerCase() === tracks[0].title.toLowerCase() &&
    obsession.artist.toLowerCase() === tracks[0].subtitle.toLowerCase();

  return {
    year: windowInfo.year,
    storyHeading: windowInfo.storyHeading,
    isEnriched: Boolean(aggregated.isEnriched),
    stats: {
      totalListens: aggregated.totalListens,
      totalMinutes: aggregated.totalMinutes,
      totalHours: Math.round(aggregated.totalMinutes / 60),
      minutesExact: Boolean(aggregated.minutesExact),
      listens: formatNumber(aggregated.totalListens),
      minutes: formatNumber(aggregated.totalMinutes),
      club: aggregated.club,
      obsession: obsession ? obsession.title : "—",
      obsessionTrack: obsession ? obsession.title : "",
      obsessionArtist: obsession ? obsession.artist : "",
      obsessionDays: obsession ? obsession.days : 0,
      obsessionPlays: obsession ? obsession.plays : 0,
      obsessionReleaseName: obsession ? obsession.releaseName : "",
      obsessionCaaReleaseMbid: obsession ? obsession.caaReleaseMbid : "",
      obsessionCaaId: obsession ? obsession.caaId : "",
      obsessionCover: obsessionMatchesTopTrack ? covers.trackCover : "",
      dailyAvg: formatNumber(aggregated.dailyAvg),
      vibe: covers.vibe,
    },
    heroCover: covers.artistCover || covers.albumCover || covers.trackCover || "",
    artists,
    tracks,
    albums,
    topRecordingMbids: aggregated.topRecordingMbids,
    genres: null,
  };
}

async function fetchWrappedData(username, { onProgressStep } = {}) {
  const windowInfo = getYearWindow();
  const cacheKey = getWrappedCacheKey(username, windowInfo.year);
  const cached = getCache(cacheKey);
  if (cached) return { data: cached, fromCache: true };

  const statsSnapshot = await fetchStatsSnapshot(username, windowInfo, onProgressStep);
  if (statsSnapshot) {
    onProgressStep?.("Resolving lead artwork", 0.41);
    const covers = await resolveTopCoversAndVibe(
      statsSnapshot.artists,
      statsSnapshot.tracks,
      statsSnapshot.albums
    );
    const data = buildWrappedPayload(windowInfo, statsSnapshot, covers);
    setCache(cacheKey, data, CACHE_TTL_WRAPPED);
    return { data, fromCache: false };
  }

  onProgressStep?.("Fetching listening history", 0.25);
  updateLoadingProgress({ visible: true, current: 1, total: 0, label: "Fetching listens" });
  const { listens, completed } = await fetchYearListens(username, windowInfo.startTs, windowInfo.endTs, {
    onProgress: (current, total) => {
      updateLoadingProgress({ visible: true, current, total, label: "Fetching listens" });
      if (total > 0) {
        onProgressStep?.("Fetching listening history", 0.22 + (current / total) * 0.2);
      }
    },
  });

  const aggregated = {
    ...aggregateListens(listens, windowInfo.elapsedDays),
    isEnriched: true,
    minutesExact: completed,
  };
  const covers = await resolveTopCoversAndVibe(
    aggregated.artists,
    aggregated.tracks,
    aggregated.albums
  );
  const data = buildWrappedPayload(windowInfo, aggregated, covers);
  setCache(cacheKey, data, CACHE_TTL_WRAPPED);
  return { data, fromCache: false };
}

function updateStatsDom(wrappedRecord) {
  document.getElementById("userScrobbles").textContent = wrappedRecord.stats.listens;
  const minutesEl = document.getElementById("userMinutes");
  minutesEl.textContent = wrappedRecord.stats.minutes;
  if (wrappedRecord.stats.minutesExact) {
    minutesEl.removeAttribute("title");
  } else {
    minutesEl.setAttribute("title", "Estimated from listen count");
  }

  const obsessionEl = document.getElementById("userObsession");
  const obsessionName = wrappedRecord.stats.obsessionTrack || wrappedRecord.stats.obsession || "—";
  obsessionEl.textContent = obsessionName;
  if (wrappedRecord.stats.obsessionTrack) {
    const fullTitle = wrappedRecord.stats.obsessionArtist
      ? `${wrappedRecord.stats.obsessionTrack} · ${wrappedRecord.stats.obsessionArtist}`
      : wrappedRecord.stats.obsessionTrack;
    obsessionEl.setAttribute("title", fullTitle);
  } else {
    obsessionEl.removeAttribute("title");
  }

  document.getElementById("userDailyAvg").textContent = wrappedRecord.stats.dailyAvg;
  document.getElementById("userVibe").textContent = wrappedRecord.stats.vibe;
}

function applyAggregatedHistory(wrappedRecord, aggregated, completed) {
  if (aggregated.totalListens > 0) {
    if (completed || aggregated.totalMinutes > wrappedRecord.stats.totalMinutes) {
      wrappedRecord.stats.totalMinutes = aggregated.totalMinutes;
      wrappedRecord.stats.totalHours = Math.round(aggregated.totalMinutes / 60);
      wrappedRecord.stats.minutes = formatNumber(aggregated.totalMinutes);
      wrappedRecord.stats.minutesExact = completed;
    }
    wrappedRecord.stats.club = aggregated.club;
    if (aggregated.totalListens > wrappedRecord.stats.totalListens) {
      wrappedRecord.stats.totalListens = aggregated.totalListens;
      wrappedRecord.stats.listens = formatNumber(aggregated.totalListens);
      wrappedRecord.stats.dailyAvg = formatNumber(aggregated.dailyAvg);
    }
  }

  const obsession = aggregated.obsession;
  if (obsession) {
    const matchesTop =
      wrappedRecord.tracks[0] &&
      obsession.title.toLowerCase() === wrappedRecord.tracks[0].title.toLowerCase() &&
      obsession.artist.toLowerCase() === wrappedRecord.tracks[0].subtitle.toLowerCase();
    wrappedRecord.stats.obsession = obsession.title;
    wrappedRecord.stats.obsessionTrack = obsession.title;
    wrappedRecord.stats.obsessionArtist = obsession.artist;
    wrappedRecord.stats.obsessionDays = obsession.days;
    wrappedRecord.stats.obsessionPlays = obsession.plays;
    wrappedRecord.stats.obsessionReleaseName = obsession.releaseName;
    wrappedRecord.stats.obsessionCaaReleaseMbid = obsession.caaReleaseMbid;
    wrappedRecord.stats.obsessionCaaId = obsession.caaId;
    if (matchesTop && wrappedRecord.tracks[0].cover) {
      wrappedRecord.stats.obsessionCover = wrappedRecord.tracks[0].cover;
    }
  }
}

async function enrichWrappedWithHistory(username, wrappedRecord, { resumeState = null, showBanner = true } = {}) {
  activeEnrichAbort?.abort();
  const controller = new AbortController();
  activeEnrichAbort = controller;
  const windowInfo = getYearWindow();

  if (showBanner) {
    updateLoadingProgress({
      visible: true,
      current: resumeState?.nextPage || 1,
      total: Math.max(
        1,
        Math.min(MAX_WRAPPED_PAGES, Math.ceil((wrappedRecord.stats.totalListens || 0) / LISTENS_PAGE_SIZE))
      ),
      label: "Syncing history",
    });
  }

  try {
    const { listens, completed } = await fetchYearListens(username, windowInfo.startTs, windowInfo.endTs, {
      knownTotal: wrappedRecord.stats.totalListens || 0,
      startPage: resumeState?.nextPage || 1,
      startCursorMaxTs: resumeState?.nextCursorMaxTs ?? windowInfo.endTs,
      initialCollected: resumeState?.listens || null,
      initialSeen: resumeState?.seen || null,
      signal: controller.signal,
      onProgress: (current, total) => {
        if (showBanner) {
          updateLoadingProgress({ visible: true, current, total, label: "Syncing history" });
        }
      },
    });
    if (controller.signal.aborted || currentWrappedData !== wrappedRecord) return;

    const aggregated = aggregateListens(listens, windowInfo.elapsedDays);
    applyAggregatedHistory(wrappedRecord, aggregated, completed);
    wrappedRecord.isEnriched = true;
    if (activeEnrichAbort === controller) {
      activeEnrichAbort = null;
    }
    persistWrappedCache(username, wrappedRecord);
    updateStatsDom(wrappedRecord);
    if (showBanner) {
      updateLoadingProgress({ visible: false });
    }
  } catch (err) {
    if (controller.signal.aborted || currentWrappedData !== wrappedRecord) return;
    if (err?.status === 404) {
      window.location.replace(`/wrapped/?not_found=${encodeURIComponent(username)}`);
      return;
    }
    document.getElementById("userObsession").textContent = wrappedRecord.stats.obsessionTrack || "—";
    if (showBanner) {
      updateLoadingProgress({
        visible: true,
        text: "History unavailable",
        showBar: false,
        showRetry: true,
      });
    }
  } finally {
    if (activeEnrichAbort === controller) {
      activeEnrichAbort = null;
    }
  }
}

function applyWrappedToDom(wrappedRecord) {
  currentWrappedData = wrappedRecord;
  updateStatsDom(wrappedRecord);

  const effectiveHero = customArtistImage || wrappedRecord.heroCover;
  const artistCoverEl = document.getElementById("artistCover");
  if (artistCoverEl) {
    if (effectiveHero) {
      artistCoverEl.style.display = "block";
      artistCoverEl.src = effectiveHero;
      attachImageFadeIn(artistCoverEl);
    } else {
      artistCoverEl.removeAttribute("src");
      artistCoverEl.style.display = "none";
    }
  }

  renderWrappedList(document.getElementById("listTopArtists"), wrappedRecord.artists, { allowImageUpload: true });
  renderWrappedList(document.getElementById("listTopTracks"), wrappedRecord.tracks);
  renderWrappedList(document.getElementById("listTopAlbums"), wrappedRecord.albums);
}

function initArtistImageUpload() {
  const input = document.getElementById("artistImageUploadInput");
  if (!input) return;

  input.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") return;
      customArtistImage = reader.result;
      preparedRecap = null;
      if (currentWrappedData) {
        applyWrappedToDom(currentWrappedData);
      }
    };
    reader.readAsDataURL(file);
  });
}

function initLandingForm() {
  const form = document.getElementById("wrapped-form");
  const input = document.getElementById("wrapped-user");
  const pill = document.getElementById("wrapped-input-pill");
  const errorEl = document.getElementById("wrapped-error");
  const submitBtn = document.getElementById("wrapped-submit-btn");
  const bubbleOverlay = document.getElementById("wrappedBubbleTransition");
  const bubbleLabel = document.getElementById("wrappedBubbleLabel");
  if (!form || !input) return;

  const setError = (msg) => {
    if (errorEl) errorEl.textContent = msg || "";
    pill?.classList.toggle("has-error", Boolean(msg));
  };

  const expandBubbleFromButton = (username) => {
    if (!bubbleOverlay) return;
    const anchorEl = submitBtn || form;
    const rect = anchorEl.getBoundingClientRect();
    const originX = Math.round(rect.left + rect.width / 2);
    const originY = Math.round(rect.top + rect.height / 2);
    bubbleOverlay.style.setProperty("--bubble-x", `${originX}px`);
    bubbleOverlay.style.setProperty("--bubble-y", `${originY}px`);
    if (bubbleLabel) {
      bubbleLabel.textContent = `Checking @${username}`;
    }
    bubbleOverlay.classList.add("is-expanding");
  };

  const collapseBubble = () => {
    bubbleOverlay?.classList.remove("is-expanding");
  };

  window.addEventListener("pageshow", () => {
    collapseBubble();
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = "Generate";
    }
  });

  const params = new URLSearchParams(window.location.search);
  const notFoundUser = (params.get("not_found") || "").trim();
  if (notFoundUser) {
    input.value = notFoundUser;
    setError(`User "${notFoundUser}" not found on ListenBrainz.`);
  }

  input.addEventListener("input", () => setError(""));

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const user = input.value.trim();
    if (!user) return;

    setError("");
    const useFullscreenTransition = !isIntroSkippedForever() && Boolean(bubbleOverlay);
    if (submitBtn) {
      submitBtn.disabled = true;
      if (!useFullscreenTransition) {
        submitBtn.textContent = "Checking...";
      }
    }

    if (useFullscreenTransition) {
      expandBubbleFromButton(user);
    }

    const verifyUser = async () => {
      const userCacheKey = `user_ok:${user.toLowerCase()}`;
      if (!getCache(userCacheKey)) {
        await listenbrainz.getUserCount(user);
        setCache(userCacheKey, true, CACHE_TTL_WRAPPED);
      }
    };

    try {
      if (useFullscreenTransition) {
        await Promise.all([verifyUser(), waitDelay(560)]);
      } else {
        await verifyUser();
      }
      addRecentUser("wrapped", user);
      trackEvent(EVENTS.SEARCH_SUBMIT, { tool: "wrapped" });
      window.location.href = `/wrapped/result.html?user=${encodeURIComponent(user)}`;
    } catch (err) {
      collapseBubble();
      setError(formatListenBrainzError(err, user));
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Generate";
      }
    }
  });
}

function setReportPendingState(pending, statusText = "Loading your Wrapped") {
  const reportEl = document.getElementById("wrapped-report");
  const inlineLoader = document.getElementById("wrappedInlineLoader");
  const inlineText = document.getElementById("wrappedInlineLoaderText");
  reportEl?.classList.toggle("is-pending", pending);
  if (inlineLoader) {
    inlineLoader.hidden = !pending;
  }
  if (inlineText && statusText) {
    inlineText.textContent = statusText;
  }
}

async function loadDirectResults(username) {
  const listArtists = document.getElementById("listTopArtists");
  const listTracks = document.getElementById("listTopTracks");
  const listAlbums = document.getElementById("listTopAlbums");
  const memoryKey = `${username.toLowerCase()}:${WRAPPED_RANGE}`;

  activeEnrichAbort?.abort();
  currentWrappedData = null;
  preparedRecap = null;
  setActionButtonsLocked(true);
  updateLoadingProgress({ visible: false });
  setReportPendingState(true, "Loading your Wrapped");

  try {
    const { data: wrappedRecord } = await fetchWrappedData(username);
    lastValidResults.set(memoryKey, wrappedRecord);
    applyWrappedToDom(wrappedRecord);
    setReportPendingState(false);
    scheduleActionButtonsUnlock(wrappedRecord);
    updateLoadingProgress({ visible: false });

    if (!wrappedRecord.isEnriched) {
      enrichWrappedWithHistory(username, wrappedRecord);
    }
  } catch (err) {
    if (err?.status === 404) {
      window.location.replace(`/wrapped/?not_found=${encodeURIComponent(username)}`);
      return;
    }
    const fallback = lastValidResults.get(memoryKey);
    if (fallback) {
      applyWrappedToDom(fallback);
      setReportPendingState(false);
      scheduleActionButtonsUnlock(fallback);
      updateLoadingProgress({ visible: false });
      return;
    }
    setReportPendingState(false);
    setActionButtonsLocked(true);
    document.getElementById("userScrobbles").textContent = "—";
    document.getElementById("userMinutes").textContent = "—";
    document.getElementById("userObsession").textContent = "—";
    document.getElementById("userDailyAvg").textContent = "—";
    document.getElementById("userVibe").textContent = "—";
    const msg = formatListenBrainzError(err, username);
    renderEmpty(listArtists, msg);
    renderEmpty(listTracks, msg);
    renderEmpty(listAlbums, msg);
    updateLoadingProgress({
      visible: true,
      text: msg,
      showBar: false,
      showRetry: true,
    });
  }
}

function populateStoryList(containerId, items, isTrackOrAlbum) {
  const container = document.getElementById(containerId);
  if (!container) return;
  const top3 = items.slice(0, 3);
  container.innerHTML = top3
    .map((item, index) => {
      const rank = index + 1;
      const rawSub = item.subtitle ? item.subtitle : `${formatNumber(item.plays)} streams`;
      const rawName = isTrackOrAlbum ? cleanReportTitle(item.title) : item.title;
      const displayName = truncateWithEllipsis(rawName, 24);
      const displaySub = truncateWithEllipsis(rawSub, 28);
      return `
        <div class="story-full-row">
          <span class="story-full-rank">${rank}</span>
          <div class="story-full-meta">
            <span class="story-full-name">${escapeHtml(displayName)}</span>
            <span class="story-full-sub">${escapeHtml(displaySub)}</span>
          </div>
        </div>
      `;
    })
    .join("");
}

function populateFullGenresList(containerId, genres) {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.innerHTML = (genres || [])
    .slice(0, 3)
    .map((genre, index) => `
      <div class="story-full-row">
        <span class="story-full-rank">${index + 1}</span>
        <div class="story-full-meta">
          <span class="story-full-name">${escapeHtml(truncateWithEllipsis(genre.name, 22))}</span>
          <span class="story-full-sub">${genre.pct}% of year</span>
        </div>
      </div>
    `)
    .join("");
}

async function ensureTopAlbumCovers(data, username, limit = 10) {
  let updated = false;
  const items = (data.albums || []).slice(0, limit);
  await Promise.all(
    items.map(async (item) => {
      if (item.cover) return;
      item.cover = await resolveAlbumCover(item.title, item.subtitle, item.caaReleaseMbid, item.caaId);
      if (item.cover) updated = true;
    })
  );
  if (updated) persistWrappedCache(username, data);
}

function populateFullCollage(data) {
  const gridEl = document.getElementById("storyFullCollageGrid");
  if (!gridEl) return;
  const albumCovers = (data.albums || []).slice(0, 10).map((al) => al.cover).filter(Boolean);
  const fallbackCovers = [
    ...(data.tracks || []).map((t) => t.cover),
    ...(data.artists || []).map((a) => a.cover),
    data.heroCover,
  ].filter(Boolean);
  const pool = albumCovers.length ? albumCovers : fallbackCovers;

  const tiles = [];
  for (let i = 0; i < 12; i++) {
    const src = pool.length ? pool[i % pool.length] : "";
    tiles.push(
      `<div class="story-full-tile">${src ? `<img src="${escapeHtml(src)}" alt="" crossorigin="anonymous" />` : ""}</div>`
    );
  }
  gridEl.innerHTML = tiles.join("");
}

function persistWrappedCache(username, data) {
  const year = data.year || new Date().getFullYear();
  setCache(getWrappedCacheKey(username, year), data, CACHE_TTL_WRAPPED);
}

async function ensureTopFiveCovers(type, data, username, limit = 5) {
  let updated = false;
  if (type === "top_artists") {
    const items = data.artists.slice(0, limit);
    await Promise.all(
      items.map(async (item) => {
        if (item.cover) return;
        item.cover = await resolveArtistCover(item.title);
        if (item.cover) updated = true;
      })
    );
  } else if (type === "top_songs") {
    const items = data.tracks.slice(0, limit);
    await Promise.all(
      items.map(async (item) => {
        if (item.cover) return;
        item.cover = await resolveTrackCover(item);
        if (item.cover) updated = true;
      })
    );
  } else if (type === "top_albums") {
    const items = data.albums.slice(0, limit);
    await Promise.all(
      items.map(async (item) => {
        if (item.cover) return;
        item.cover = await resolveAlbumCover(item.title, item.subtitle, item.caaReleaseMbid, item.caaId);
        if (item.cover) updated = true;
      })
    );
  }
  if (updated) persistWrappedCache(username, data);
}

async function ensureObsessionCover(data, username) {
  if (data.stats.obsessionCover) return data.stats.obsessionCover;
  const trackName = data.stats.obsessionTrack || "";
  const artistName = data.stats.obsessionArtist || "";
  if (!trackName) return data.tracks[0]?.cover || data.heroCover || "";

  const matched = data.tracks.find(
    (t) =>
      t.title.toLowerCase() === trackName.toLowerCase() &&
      t.subtitle.toLowerCase() === artistName.toLowerCase()
  );
  if (matched?.cover) {
    data.stats.obsessionCover = matched.cover;
    persistWrappedCache(username, data);
    return matched.cover;
  }

  const resolved = await resolveTrackCover({
    title: trackName,
    subtitle: artistName,
    releaseName: data.stats.obsessionReleaseName || matched?.releaseName || "",
    caaReleaseMbid: data.stats.obsessionCaaReleaseMbid || matched?.caaReleaseMbid || "",
    caaId: data.stats.obsessionCaaId || matched?.caaId || "",
  });
  data.stats.obsessionCover = resolved || data.tracks[0]?.cover || data.heroCover || "";
  persistWrappedCache(username, data);
  return data.stats.obsessionCover;
}

async function resolveAlbumGenres(albumTitle, artistName) {
  try {
    const query = `${albumTitle} ${artistName}`.trim();
    if (!query) return [];
    const res = await deezer.search("album", query, 1);
    const albumId = res?.data?.[0]?.id;
    if (!albumId) return [];
    const detail = await deezer.getAlbum(albumId);
    const list = detail?.genres?.data || [];
    return list.map((g) => (g?.name || "").trim()).filter(Boolean);
  } catch {
    return [];
  }
}

function normalizeTagKey(tag) {
  return String(tag || "")
    .toLowerCase()
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function formatGenreLabel(tag) {
  return String(tag || "")
    .trim()
    .split(/(\s+|-)/)
    .map((part) => {
      if (!part || /^[\s-]+$/.test(part)) return part;
      const lower = part.toLowerCase();
      if (lower === "r&b" || lower === "edm" || lower === "mpb" || lower === "uk" || lower === "k" || lower === "j") {
        return lower.toUpperCase();
      }
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join("");
}

function addWeightedTag(tagMap, rawName, weight) {
  const key = normalizeTagKey(rawName);
  if (!key || key.length < 2 || key.length > 26 || /^\d+$/.test(key)) return;
  const existing = tagMap.get(key);
  if (existing) {
    existing.weight += weight;
  } else {
    tagMap.set(key, { name: formatGenreLabel(rawName), weight });
  }
}

async function resolveTopTrackMbids(data, username) {
  if (Array.isArray(data.topRecordingMbids) && data.topRecordingMbids.length) {
    return data.topRecordingMbids;
  }
  const fromTracks = (data.tracks || [])
    .filter((t) => t.recordingMbid)
    .map((t) => ({ mbid: t.recordingMbid, plays: Number(t.plays || 1) }));
  if (fromTracks.length >= 5) return fromTracks;

  try {
    const statsRes = await listenbrainz.getUserStatsRecordings(username, {
      range: WRAPPED_RANGE,
      count: 25,
    });
    const recordings = statsRes?.payload?.recordings || [];
    const mapped = recordings
      .filter((r) => r?.recording_mbid)
      .map((r) => ({ mbid: r.recording_mbid, plays: Number(r.listen_count || 1) }));
    if (mapped.length) {
      data.topRecordingMbids = mapped;
      return mapped;
    }
  } catch {
  }
  return fromTracks;
}

async function ensureTopGenres(data, username, { onlyOfficialGenres = true } = {}) {
  const cacheField = onlyOfficialGenres ? "genresOfficial" : "genresAll";
  if (Array.isArray(data[cacheField]) && data[cacheField].length >= 5) {
    return data[cacheField];
  }

  const genreWeights = new Map();
  const trackMbids = await resolveTopTrackMbids(data, username);

  if (trackMbids.length) {
    try {
      const metadata = await listenbrainz.getRecordingMetadata(
        trackMbids.map((item) => item.mbid),
        "tag"
      );
      for (const { mbid, plays } of trackMbids) {
        const tagBlock = metadata?.[mbid]?.tag;
        if (!tagBlock) continue;

        const sources = [
          { list: tagBlock.recording || [], mult: 1.5 },
          { list: tagBlock.release_group || [], mult: 1.2 },
          { list: tagBlock.artist || [], mult: 1.0 },
        ];

        for (const { list, mult } of sources) {
          const candidates = onlyOfficialGenres
            ? list.filter((entry) => entry?.genre_mbid && entry?.tag)
            : list.filter((entry) => entry?.tag);
          for (const entry of candidates.slice(0, 6)) {
            const votes = Math.max(1, Number(entry.count || 1));
            addWeightedTag(genreWeights, entry.tag, plays * mult * Math.log1p(votes));
          }
        }
      }
    } catch {
    }
  }

  if (genreWeights.size < 5) {
    const albumSources = data.albums.length
      ? data.albums.slice(0, 10)
      : data.tracks.slice(0, 10);

    const results = await Promise.all(
      albumSources.map(async (entry) => ({
        plays: Number(entry.plays || 1),
        genres: await resolveAlbumGenres(entry.releaseName || entry.title, entry.subtitle),
      }))
    );

    for (const { plays, genres } of results) {
      if (!genres.length) continue;
      const share = plays / genres.length;
      for (const genreName of genres) {
        addWeightedTag(genreWeights, genreName, share);
      }
    }
  }

  const sorted = Array.from(genreWeights.values())
    .sort((a, b) => b.weight - a.weight || a.name.localeCompare(b.name))
    .slice(0, 5);

  let computed;
  if (!sorted.length) {
    computed = [{ name: data.stats.vibe || "Eclectic", pct: 100 }];
  } else {
    const totalWeight = sorted.reduce((sum, item) => sum + item.weight, 0);
    const raw = sorted.map((item) => ({
      name: item.name,
      exact: (item.weight / totalWeight) * 100,
      pct: Math.floor((item.weight / totalWeight) * 100),
    }));
    let remainder = 100 - raw.reduce((sum, item) => sum + item.pct, 0);
    raw
      .slice()
      .sort((a, b) => (b.exact - b.pct) - (a.exact - a.pct))
      .forEach((item) => {
        if (remainder > 0) {
          item.pct += 1;
          remainder -= 1;
        }
      });
    computed = raw.map(({ name, pct }) => ({ name, pct: Math.max(1, pct) }));
  }

  data[cacheField] = computed;
  persistWrappedCache(username, data);
  return computed;
}

function populateTopChartsCard(items, { squircle = false, showArtist = false, customTopCover = "" } = {}) {
  const listEl = document.getElementById("storyTopChartsList");
  if (!listEl) return;
  listEl.classList.toggle("story-topchart-list--squircle", squircle);

  const top5 = items.slice(0, 5);
  listEl.innerHTML = top5
    .map((item, idx) => {
      const rank = idx + 1;
      const rawTitle = showArtist ? cleanReportTitle(item.title) : item.title;
      const displayTitle = truncateWithEllipsis(rawTitle, 28);
      const playsText = `${formatNumber(item.plays)} plays`;
      const subText = showArtist && item.subtitle
        ? `${truncateWithEllipsis(item.subtitle, 22)} · ${playsText}`
        : playsText;
      const coverSrc = idx === 0 && customTopCover ? customTopCover : item.cover || "";
      return `
        <div class="story-topchart-row">
          <span class="story-topchart-rank">${rank}</span>
          <div class="story-topchart-avatar">
            ${coverSrc ? `<img src="${escapeHtml(coverSrc)}" alt="" crossorigin="anonymous" />` : ""}
          </div>
          <div class="story-topchart-meta">
            <span class="story-topchart-row-title">${escapeHtml(displayTitle)}</span>
            <span class="story-topchart-row-plays">${escapeHtml(subText)}</span>
          </div>
        </div>
      `;
    })
    .join("");
}

function populateMinutesCard(data) {
  const hours = data.stats.totalHours ?? Math.round((data.stats.totalMinutes || 0) / 60);
  document.getElementById("storyMinutesBigValue").textContent = data.stats.minutes;
  document.getElementById("storyMinutesBigUnit").textContent = "minutes";
  document.getElementById("storyClubTitle").textContent = data.stats.club || "Listener Club";
  document.getElementById("storyMetricHours").textContent = formatNumber(hours);
  document.getElementById("storyMetricListens").textContent = data.stats.listens;
  document.getElementById("storyMetricDailyAvg").textContent = data.stats.dailyAvg;
}

function setStoryImage(imgEl, url) {
  if (!imgEl) return;
  if (url) {
    imgEl.style.display = "block";
    imgEl.src = url;
  } else {
    imgEl.removeAttribute("src");
    imgEl.style.display = "none";
  }
}

function populateObsessionCard(data, coverUrl) {
  setStoryImage(document.getElementById("storyObsessionImage"), coverUrl);
  const title = data.stats.obsessionTrack || data.stats.obsession || "—";
  const artist = data.stats.obsessionArtist || "";
  const matchedTrack = data.tracks.find(
    (t) =>
      t.title.toLowerCase() === title.toLowerCase() &&
      (!artist || t.subtitle.toLowerCase() === artist.toLowerCase())
  );
  const plays = Number(data.stats.obsessionPlays || matchedTrack?.plays || 0);

  document.getElementById("storyObsessionTitle").textContent = truncateWithEllipsis(cleanReportTitle(title), 24);
  document.getElementById("storyObsessionArtist").textContent = truncateWithEllipsis(artist, 32);
  document.getElementById("storyObsessionPlays").textContent = plays > 0 ? formatNumber(plays) : "—";
}

function populateGenresCard(genres) {
  const chartEl = document.getElementById("storyGenresChart");
  if (!chartEl) return;
  const maxPct = Math.max(...genres.map((g) => g.pct), 1);
  chartEl.style.gridTemplateColumns = `repeat(${Math.max(1, genres.length)}, minmax(0, 1fr))`;

  chartEl.innerHTML = genres
    .map((genre, idx) => {
      const rank = idx + 1;
      const colModifier = rank === 1
        ? " story-genre-col--first"
        : rank === 2
          ? " story-genre-col--second"
          : "";
      const barHeight = Math.round(30 + (genre.pct / maxPct) * 58);
      return `
        <div class="story-genre-col${colModifier}">
          <span class="story-genre-pct">${genre.pct}%</span>
          <div class="story-genre-bar" style="height: ${barHeight}%;">
            <span class="story-genre-rank">#${rank}</span>
            <span class="story-genre-name">${escapeHtml(genre.name)}</span>
          </div>
        </div>
      `;
    })
    .join("");
}

function waitForStoryImages(rootEl, timeoutMs = 2500) {
  if (!rootEl) return Promise.resolve();
  const images = Array.from(rootEl.querySelectorAll("img")).filter((img) => img.getAttribute("src"));
  if (!images.length) return Promise.resolve();

  const waitEach = images.map(
    (img) =>
      new Promise((resolve) => {
        if (img.complete && img.naturalWidth > 0) {
          resolve();
          return;
        }
        const done = () => resolve();
        img.addEventListener("load", done, { once: true });
        img.addEventListener("error", done, { once: true });
      })
  );

  return Promise.race([
    Promise.all(waitEach),
    new Promise((resolve) => setTimeout(resolve, timeoutMs)),
  ]);
}

function initExportModal(username) {
  const openBtn = document.getElementById("export-wrapped-btn");
  const settingsModal = document.getElementById("generationSettingsModal");
  const generationModal = document.getElementById("generationModal");
  const step1 = document.getElementById("step1");
  const step2 = document.getElementById("step2");
  const step3 = document.getElementById("step3");
  const closeBtn = document.getElementById("closeSettingsModal");
  const nextToStep2Btn = document.getElementById("nextToStep2Btn");
  const backToStep1Btn = document.getElementById("backToStep1Btn");
  const nextToStep3Btn = document.getElementById("nextToStep3Btn");
  const backToStep2Btn = document.getElementById("backToStep2Btn");
  const confirmBtn = document.getElementById("confirmSettingsBtn");
  const bgPicker = document.getElementById("bgStylePicker");
  const meshBgEl = document.getElementById("storyReportBackground");
  const exportTypePicker = document.getElementById("exportTypePicker");

  if (!openBtn || !settingsModal) return;

  const bgControls = initExportBgControls({ pickerEl: bgPicker, targetEl: meshBgEl });
  const radioRows = Array.from(exportTypePicker?.querySelectorAll(".ld-radio-row") || []);

  const syncRadioIcons = (animateSelected = false) => {
    radioRows.forEach((row) => {
      const input = row.querySelector('input[type="radio"]');
      const icon = row.querySelector("animate-icons");
      const isSelected = Boolean(input?.checked);
      row.classList.toggle("is-selected", isSelected);
      if (!icon) return;
      const nextName = isSelected ? "circle-dot" : "circle";
      if (icon.getAttribute("name") !== nextName) {
        icon.setAttribute("name", nextName);
      }
      if (isSelected && animateSelected) {
        icon.startAnimation?.();
      }
    });
  };

  radioRows.forEach((row) => {
    const input = row.querySelector('input[type="radio"]');
    input?.addEventListener("change", () => syncRadioIcons(true));
    row.addEventListener("mouseenter", () => {
      row.querySelector("animate-icons")?.startAnimation?.();
    });
    row.addEventListener("mouseleave", () => {
      row.querySelector("animate-icons")?.stopAnimation?.();
    });
  });

  const getSelectedExportType = () => {
    const checked = exportTypePicker?.querySelector('input[name="wrappedExportType"]:checked');
    return checked?.value || "full_recap";
  };

  const officialGenresRow = document.getElementById("officialGenresRow");

  const showStep = (stepNumber) => {
    if (step1) step1.style.display = stepNumber === 1 ? "block" : "none";
    if (step2) step2.style.display = stepNumber === 2 ? "block" : "none";
    if (step3) step3.style.display = stepNumber === 3 ? "block" : "none";
    if (stepNumber === 3 && officialGenresRow) {
      const type = getSelectedExportType();
      officialGenresRow.style.display = type === "full_recap" || type === "top_genres" ? "flex" : "none";
    }
  };

  const openModal = () => {
    if (!currentWrappedData) return;
    syncRadioIcons(false);
    showStep(1);
    settingsModal.classList.add("show");
  };

  openExportSettingsModal = openModal;

  const closeModal = () => {
    settingsModal.classList.remove("show");
  };

  openBtn.addEventListener("click", openModal);
  closeBtn?.addEventListener("click", closeModal);

  settingsModal.addEventListener("click", (e) => {
    if (e.target === settingsModal) closeModal();
  });

  nextToStep2Btn?.addEventListener("click", () => showStep(2));
  backToStep1Btn?.addEventListener("click", () => showStep(1));
  nextToStep3Btn?.addEventListener("click", () => showStep(3));
  backToStep2Btn?.addEventListener("click", () => showStep(2));

  confirmBtn?.addEventListener("click", async () => {
    if (!currentWrappedData) return;
    closeModal();

    const exportType = getSelectedExportType();
    const selectedBg = bgControls.getSelectedStyle();
    const service = document.getElementById("serviceSelect")?.value || "listendeck";
    const isLight = Boolean(document.getElementById("themeToggleCheckbox")?.checked);
    const isAnimated = Boolean(document.getElementById("animatedExportCheckbox")?.checked);
    const onlyOfficialGenres = Boolean(document.getElementById("officialGenresCheckbox")?.checked);
    const year = currentWrappedData.year || new Date().getFullYear();

    const stateLoading = document.getElementById("generationStateLoading");
    const stateComplete = document.getElementById("generationStateComplete");
    const progressTextEl = document.getElementById("generationProgressText");
    const cancelLink = document.getElementById("generationCancelLink");
    const exportAbort = isAnimated ? new AbortController() : null;
    let cancelRevealTimer = null;

    const handleCancelClick = (event) => {
      event.preventDefault();
      exportAbort?.abort();
    };

    if (cancelLink) {
      cancelLink.hidden = true;
      if (isAnimated) {
        cancelLink.addEventListener("click", handleCancelClick);
        cancelRevealTimer = setTimeout(() => {
          if (!exportAbort?.signal.aborted) {
            cancelLink.hidden = false;
          }
        }, 8000);
      }
    }

    const cleanupCancelLink = () => {
      clearTimeout(cancelRevealTimer);
      if (cancelLink) {
        cancelLink.removeEventListener("click", handleCancelClick);
        cancelLink.hidden = true;
      }
    };

    const setProgress = (ratio) => {
      if (progressTextEl) {
        progressTextEl.textContent = `${Math.round(ratio * 100)}%`;
      }
    };
    setProgress(0);
    if (generationModal) {
      stateLoading.style.display = "flex";
      stateComplete.style.display = "none";
      generationModal.classList.add("show");
    }

    const reportEl = document.getElementById("storyReport");
    reportEl.className = isLight ? "theme-light" : "theme-dark";
    bgControls.applyCurrentBg();

    const meshStyles = getComputedStyle(meshBgEl);
    const blob1Color = meshStyles.getPropertyValue("--blob-1-color").trim() || "#7c3aed";
    const blob2Color = meshStyles.getPropertyValue("--blob-2-color").trim() || "#4f46e5";
    reportEl.style.setProperty("--blob-1-color", blob1Color);
    reportEl.style.setProperty("--blob-2-color", blob2Color);

    const titleEl = document.getElementById("storyReportTitle");
    const serviceEl = document.getElementById("storyServiceLogo");
    const periodHeaderEl = document.getElementById("storyPeriodHeader");
    const headingEl = document.getElementById("storyMonthYear");
    const subtitleEl = document.getElementById("storyTotalMinutes");
    const fullCollageEl = document.getElementById("storyFullCollage");

    const fullBody = document.getElementById("storyBody");
    const topChartsBody = document.getElementById("storyTopChartsBody");
    const minutesBody = document.getElementById("storyMinutesBody");
    const obsessionBody = document.getElementById("storyObsessionBody");
    const genresBody = document.getElementById("storyGenresBody");

    [fullBody, topChartsBody, minutesBody, obsessionBody, genresBody].forEach((el) => {
      if (el) el.style.display = "none";
    });
    periodHeaderEl?.classList.toggle("story-full-period", exportType === "full_recap");
    if (fullCollageEl) {
      fullCollageEl.style.display = exportType === "full_recap" ? "block" : "none";
    }

    serviceEl.innerHTML = SERVICE_LOGOS[service] || "";
    let activeBody = fullBody;
    let resolvedGenres = null;
    let resolvedObsessionCover = "";

    try {
      if (exportType === "full_recap") {
        titleEl.textContent = "Wrapped";
        headingEl.textContent = currentWrappedData.storyHeading || `${year} WRAPPED`;
        const metricLabel = `${currentWrappedData.stats.minutes} minutes`;
        subtitleEl.innerHTML = `${escapeHtml(metricLabel)} · <span class="story-full-user">@${escapeHtml(username)}</span>`;

        const [, genres] = await Promise.all([
          ensureTopAlbumCovers(currentWrappedData, username, 10),
          ensureTopGenres(currentWrappedData, username, { onlyOfficialGenres }),
        ]);
        resolvedGenres = genres;

        if (!isAnimated) {
          populateFullCollage(currentWrappedData);
          populateStoryList("storyListArtists", currentWrappedData.artists, false);
          populateStoryList("storyListSongs", currentWrappedData.tracks, true);
          populateStoryList("storyListAlbums", currentWrappedData.albums, true);
          populateFullGenresList("storyListGenres", genres);
          fullBody.style.display = "grid";
          activeBody = reportEl;
        }
      } else if (exportType === "top_artists" || exportType === "top_songs" || exportType === "top_albums") {
        titleEl.textContent = `Wrapped ${year}`;
        subtitleEl.textContent = "";
        await ensureTopFiveCovers(exportType, currentWrappedData, username);

        if (!isAnimated) {
          if (exportType === "top_artists") {
            headingEl.textContent = "TOP ARTISTS";
            populateTopChartsCard(currentWrappedData.artists, {
              squircle: false,
              showArtist: false,
              customTopCover: customArtistImage || "",
            });
          } else if (exportType === "top_songs") {
            headingEl.textContent = "TOP SONGS";
            populateTopChartsCard(currentWrappedData.tracks, {
              squircle: true,
              showArtist: true,
            });
          } else {
            headingEl.textContent = "TOP ALBUMS";
            populateTopChartsCard(currentWrappedData.albums, {
              squircle: true,
              showArtist: true,
            });
          }

          topChartsBody.style.display = "flex";
          activeBody = topChartsBody;
        }
      } else if (exportType === "minutes_club") {
        titleEl.textContent = `Wrapped ${year}`;
        headingEl.textContent = "TIME LISTENED";
        subtitleEl.textContent = "";
        if (!isAnimated) {
          populateMinutesCard(currentWrappedData);
          minutesBody.style.display = "flex";
          activeBody = minutesBody;
        }
      } else if (exportType === "obsession") {
        titleEl.textContent = `Wrapped ${year}`;
        headingEl.textContent = "OBSESSION";
        subtitleEl.textContent = "";
        resolvedObsessionCover = await ensureObsessionCover(currentWrappedData, username);
        if (!isAnimated) {
          populateObsessionCard(currentWrappedData, resolvedObsessionCover);
          obsessionBody.style.display = "flex";
          activeBody = obsessionBody;
        }
      } else if (exportType === "top_genres") {
        titleEl.textContent = `Wrapped ${year}`;
        headingEl.textContent = "TOP GENRES";
        const genres = await ensureTopGenres(currentWrappedData, username, { onlyOfficialGenres });
        resolvedGenres = genres;
        if (!isAnimated) {
          const topGenre = genres[0];
          subtitleEl.textContent = topGenre
            ? `${topGenre.name} led your year at ${topGenre.pct}%`
            : "";
          populateGenresCard(genres);
          genresBody.style.display = "flex";
          activeBody = genresBody;
        }
      }

      const fileNameBase = exportType === "full_recap"
        ? `listendeck_wrapped_${username}_${WRAPPED_RANGE}`
        : `listendeck_wrapped_${username}_${exportType}`;

      if (isAnimated) {
        await exportAnimatedWrappedCard({
          exportType,
          wrappedData: currentWrappedData,
          username,
          year,
          isLight,
          blob1: blob1Color,
          blob2: blob2Color,
          service,
          serviceLogoSvg: SERVICE_LOGOS[service] || "",
          customArtistImage: customArtistImage || "",
          obsessionCover: resolvedObsessionCover,
          genres: resolvedGenres,
          fileNameBase,
          onProgress: setProgress,
          signal: exportAbort?.signal,
        });
      } else {
        const progressCtrl = startEstimatedProgress(setProgress);
        try {
          await Promise.all([waitForStoryImages(activeBody), document.fonts?.ready]);
          await new Promise((resolve) => setTimeout(resolve, 200));

          await exportNodeAsPng(reportEl, `${fileNameBase}.png`, {
            filter: (node) => {
              if (node instanceof HTMLElement && node.style.display === "none") return false;
              if (node instanceof HTMLImageElement && !node.getAttribute("src")) return false;
              return true;
            },
          });
          progressCtrl.finish();
        } finally {
          progressCtrl.stop();
        }
      }

      trackEvent(EVENTS.EXPORT_CARD, {
        tool: "wrapped",
        action: "download",
        format: isAnimated ? "video" : "story",
        type: exportType,
        style: selectedBg,
      });
      cleanupCancelLink();
      if (progressTextEl) progressTextEl.textContent = "";
      if (generationModal) {
        stateLoading.style.display = "none";
        stateComplete.style.display = "flex";
        setTimeout(() => generationModal.classList.remove("show"), 900);
      }
    } catch (err) {
      cleanupCancelLink();
      if (err?.name !== "AbortError") {
        console.error("Wrapped export failed:", err);
      }
      if (progressTextEl) progressTextEl.textContent = "";
      generationModal?.classList.remove("show");
    }
  });
}

function rgbToHsl(red, green, blue) {
  const r = red / 255;
  const g = green / 255;
  const b = blue / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2;
  if (max === min) {
    return { hue: 0, saturation: 0, lightness };
  }
  const delta = max - min;
  const saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min);
  let hue = 0;
  if (max === r) {
    hue = ((g - b) / delta + (g < b ? 6 : 0)) * 60;
  } else if (max === g) {
    hue = ((b - r) / delta + 2) * 60;
  } else {
    hue = ((r - g) / delta + 4) * 60;
  }
  return { hue, saturation, lightness };
}

function hslToHex(hue, saturation, lightness) {
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const prime = (((hue % 360) + 360) % 360) / 60;
  const secondary = chroma * (1 - Math.abs((prime % 2) - 1));
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;

  if (prime < 1) {
    r1 = chroma;
    g1 = secondary;
  } else if (prime < 2) {
    r1 = secondary;
    g1 = chroma;
  } else if (prime < 3) {
    g1 = chroma;
    b1 = secondary;
  } else if (prime < 4) {
    g1 = secondary;
    b1 = chroma;
  } else if (prime < 5) {
    r1 = secondary;
    b1 = chroma;
  } else {
    r1 = chroma;
    b1 = secondary;
  }

  const offset = lightness - chroma / 2;
  const toHex = (channel) =>
    Math.round(Math.max(0, Math.min(255, (channel + offset) * 255)))
      .toString(16)
      .padStart(2, "0");

  return `#${toHex(r1)}${toHex(g1)}${toHex(b1)}`;
}

let staticNoiseReady = false;

function ensureStageNoiseTexture() {
  if (staticNoiseReady) return;
  staticNoiseReady = true;
  try {
    const tileSize = 96;
    const tileCanvas = document.createElement("canvas");
    tileCanvas.width = tileSize;
    tileCanvas.height = tileSize;
    const ctx = tileCanvas.getContext("2d");
    const imgData = ctx.createImageData(tileSize, tileSize);
    const pixels = imgData.data;
    for (let i = 0; i < pixels.length; i += 4) {
      const grain = Math.floor(Math.random() * 256);
      pixels[i] = grain;
      pixels[i + 1] = grain;
      pixels[i + 2] = grain;
      pixels[i + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);
    document.documentElement.style.setProperty(
      "--stage-noise-url",
      `url("${tileCanvas.toDataURL("image/png")}")`
    );
  } catch {
  }
}

function extractPaletteFromImage(loadedImage, variant = "flare") {
  try {
    const sampleSize = 28;
    const probeCanvas = document.createElement("canvas");
    probeCanvas.width = sampleSize;
    probeCanvas.height = sampleSize;
    const ctx = probeCanvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(loadedImage, 0, 0, sampleSize, sampleSize);
    const pixels = ctx.getImageData(0, 0, sampleSize, sampleSize).data;

    const hueBuckets = Array.from({ length: 12 }, (_, index) => ({
      index,
      weight: 0,
      sinSum: 0,
      cosSum: 0,
      satSum: 0,
      lightSum: 0,
    }));

    for (let idx = 0; idx < pixels.length; idx += 4) {
      if (pixels[idx + 3] < 180) continue;
      const { hue, saturation, lightness } = rgbToHsl(pixels[idx], pixels[idx + 1], pixels[idx + 2]);
      if (saturation < 0.16 || lightness < 0.12 || lightness > 0.89) continue;

      const weight = saturation * (1 - Math.abs(lightness - 0.52));
      if (weight <= 0.03) continue;
      const bucketIndex = Math.min(11, Math.floor(hue / 30));
      const radians = (hue * Math.PI) / 180;
      const bucket = hueBuckets[bucketIndex];
      bucket.weight += weight;
      bucket.sinSum += Math.sin(radians) * weight;
      bucket.cosSum += Math.cos(radians) * weight;
      bucket.satSum += saturation * weight;
      bucket.lightSum += lightness * weight;
    }

    const ranked = hueBuckets
      .filter((bucket) => bucket.weight > 0.25)
      .sort((a, b) => b.weight - a.weight);

    if (!ranked.length) {
      return { ...DEFAULT_STAGE_MESH, variant };
    }

    const resolveBucketHsl = (bucket, lightBoost = 0) => {
      const avgHue = ((Math.atan2(bucket.sinSum, bucket.cosSum) * 180) / Math.PI + 360) % 360;
      const avgSat = Math.max(0.68, Math.min(0.95, bucket.satSum / bucket.weight));
      const avgLight = Math.max(0.46, Math.min(0.64, bucket.lightSum / bucket.weight + lightBoost));
      return { hue: avgHue, sat: avgSat, light: avgLight };
    };

    const primary = resolveBucketHsl(ranked[0], 0.03);
    const distinctSecond = ranked.find((candidate) => {
      const dist = Math.abs(candidate.index - ranked[0].index);
      return Math.min(dist, 12 - dist) >= 2;
    });
    const distinctThird = ranked.find((candidate) => {
      if (candidate === ranked[0] || candidate === distinctSecond) return false;
      const dist = Math.abs(candidate.index - ranked[0].index);
      return Math.min(dist, 12 - dist) >= 3;
    });

    const secondary = distinctSecond
      ? resolveBucketHsl(distinctSecond, 0)
      : { hue: (primary.hue + 44) % 360, sat: primary.sat * 0.94, light: Math.max(0.44, primary.light * 0.9) };

    const tertiary = distinctThird
      ? resolveBucketHsl(distinctThird, 0.02)
      : { hue: (primary.hue + 308) % 360, sat: Math.max(0.7, primary.sat), light: 0.54 };

    return {
      c1: hslToHex(primary.hue, primary.sat, primary.light),
      c2: hslToHex(secondary.hue, secondary.sat, secondary.light),
      c3: hslToHex(tertiary.hue, tertiary.sat, tertiary.light),
      c4: "#6d28d9",
      variant,
    };
  } catch {
    return { ...DEFAULT_STAGE_MESH, variant };
  }
}

function loadImageProbe(src, useCors, timeoutMs = 4500) {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const probe = new Image();
    if (useCors && !src.startsWith("data:") && !src.startsWith("blob:")) {
      probe.crossOrigin = "anonymous";
    }
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };
    const timer = setTimeout(() => finish(null), timeoutMs);
    probe.onload = () => finish(probe.naturalWidth > 0 ? probe : null);
    probe.onerror = () => finish(null);
    probe.src = src;
  });
}

async function preloadSlideImage(src, { extractPalette = false, variant = "flare" } = {}) {
  if (!src) return { ...DEFAULT_STAGE_MESH, variant };
  const paletteKey = `${src}::${variant}`;
  if (extractPalette && cachedCoverPalettes.has(paletteKey)) {
    return cachedCoverPalettes.get(paletteKey);
  }

  const corsImage = await loadImageProbe(src, true);
  if (corsImage) {
    if (!extractPalette) return { ...DEFAULT_STAGE_MESH, variant };
    const palette = extractPaletteFromImage(corsImage, variant);
    cachedCoverPalettes.set(paletteKey, palette);
    return palette;
  }

  await loadImageProbe(src, false);
  const fallback = { ...DEFAULT_STAGE_MESH, variant };
  if (extractPalette) {
    cachedCoverPalettes.set(paletteKey, fallback);
  }
  return fallback;
}

async function preloadAudioPreview(rawUrl) {
  if (!rawUrl) return "";
  if (cachedAudioObjectUrls.has(rawUrl)) {
    return cachedAudioObjectUrls.get(rawUrl);
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(rawUrl, { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      const audioBlob = await res.blob();
      if (audioBlob.size > 0) {
        const objectUrl = URL.createObjectURL(audioBlob);
        cachedAudioObjectUrls.set(rawUrl, objectUrl);
        return objectUrl;
      }
    }
  } catch {
  }

  return new Promise((resolve) => {
    const audioProbe = new Audio();
    audioProbe.preload = "auto";
    let settled = false;
    const finish = (resolvedUrl) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (resolvedUrl) {
        cachedAudioObjectUrls.set(rawUrl, resolvedUrl);
      }
      resolve(resolvedUrl);
    };
    const timer = setTimeout(() => finish(rawUrl), 3500);
    audioProbe.addEventListener("canplaythrough", () => finish(rawUrl), { once: true });
    audioProbe.addEventListener("loadeddata", () => finish(rawUrl), { once: true });
    audioProbe.addEventListener("error", () => finish(""), { once: true });
    audioProbe.src = rawUrl;
    audioProbe.load();
  });
}

function renderVinylDiscMarkup(coverSrc) {
  return `
    <div class="stage-vinyl-disc" aria-hidden="true">
      <div class="stage-vinyl-label">
        ${coverSrc ? `<img src="${escapeHtml(coverSrc)}" alt="" />` : ""}
        <span class="stage-vinyl-hole"></span>
      </div>
    </div>
  `;
}

function renderTopTenListMarkup(entries, { roundMedia = false, showSubtitle = false }) {
  const followEntries = entries.slice(1, 10);
  if (!followEntries.length) return "";
  const maxPlays = Math.max(Number(entries[0]?.plays || 1), 1);
  const shapeClass = roundMedia ? " is-round" : "";

  const rowsHtml = followEntries
    .map((entry, idx) => {
      const rank = idx + 2;
      const delayMs = 95 + idx * 36;
      const displayTitle = showSubtitle ? cleanReportTitle(entry.title) : entry.title;
      const ratioPct = Math.max(8, Math.min(100, Math.round((Number(entry.plays || 0) / maxPlays) * 100)));

      return `
        <div class="stage-topten-row stage-stagger" style="--stagger: ${delayMs}ms; --play-ratio: ${ratioPct}%">
          <span class="stage-topten-rank">#${rank}</span>
          <div class="stage-topten-thumb${shapeClass}">
            ${entry.cover ? `<img src="${escapeHtml(entry.cover)}" alt="" />` : ""}
          </div>
          <div class="stage-topten-info">
            <strong class="stage-topten-title">${escapeHtml(displayTitle)}</strong>
            ${showSubtitle && entry.subtitle ? `<span class="stage-topten-sub">${escapeHtml(entry.subtitle)}</span>` : ""}
          </div>
          <span class="stage-topten-plays">${formatNumber(entry.plays)} plays</span>
        </div>
      `;
    })
    .join("");

  return `<div class="stage-topten-list">${rowsHtml}</div>`;
}

function assignSlidePreviewTracks(
  previewPool,
  obsessionAudioEntry,
  topArtistName,
  topAlbumName,
  breakoutArtistName = ""
) {
  if (!previewPool.length && !obsessionAudioEntry) {
    return {
      intro: null,
      minutes: null,
      comparison: null,
      genres: null,
      obsession: null,
      artists: null,
      breakout: null,
      albums: null,
      songs: null,
      recap: null,
    };
  }

  const usedUrls = new Set();
  const pickTrack = (predicate = null) => {
    if (predicate) {
      const unusedMatch = previewPool.find((item) => !usedUrls.has(item.src) && predicate(item));
      if (unusedMatch) {
        usedUrls.add(unusedMatch.src);
        return unusedMatch;
      }
    }
    const nextUnused = previewPool.find((item) => !usedUrls.has(item.src));
    if (nextUnused) {
      usedUrls.add(nextUnused.src);
      return nextUnused;
    }
    if (predicate) {
      const anyMatch = previewPool.find(predicate);
      if (anyMatch) return anyMatch;
    }
    return previewPool[usedUrls.size % previewPool.length] || obsessionAudioEntry || null;
  };

  const songsTrack = previewPool[0] || obsessionAudioEntry;
  if (songsTrack?.src) {
    usedUrls.add(songsTrack.src);
  }

  let obsessionTrack = obsessionAudioEntry;
  if (obsessionTrack?.src && !usedUrls.has(obsessionTrack.src)) {
    usedUrls.add(obsessionTrack.src);
  } else if (!obsessionTrack?.src) {
    obsessionTrack = pickTrack();
  }

  const normalizedTopArtist = normalizeMatch(topArtistName);
  const artistsTrack = pickTrack(
    (entry) => normalizedTopArtist && normalizeMatch(entry.artist).includes(normalizedTopArtist)
  );

  const normalizedBreakoutArtist = normalizeMatch(breakoutArtistName);
  const breakoutTrack = normalizedBreakoutArtist
    ? pickTrack((entry) => normalizeMatch(entry.artist).includes(normalizedBreakoutArtist))
    : null;

  const normalizedTopAlbum = normalizeMatch(topAlbumName);
  const albumsTrack = pickTrack(
    (entry) => normalizedTopAlbum && normalizeMatch(entry.album).includes(normalizedTopAlbum)
  );

  const introTrack = pickTrack();
  const minutesTrack = pickTrack();
  const comparisonTrack = pickTrack();
  const genresTrack = pickTrack();
  const recapTrack = pickTrack();

  return {
    intro: introTrack,
    minutes: minutesTrack,
    comparison: comparisonTrack,
    genres: genresTrack,
    obsession: obsessionTrack,
    artists: artistsTrack,
    breakout: breakoutTrack,
    albums: albumsTrack,
    songs: songsTrack,
    recap: recapTrack,
  };
}

async function fetchLastYearSummary(username, currentYear) {
  const prevYear = currentYear - 1;
  const cacheKey = `wrapped:last_year:v2:${username.toLowerCase()}:${prevYear}`;
  const cached = getCache(cacheKey);
  if (cached) return cached;

  try {
    const artistsRes = await listenbrainz.getUserStatsArtists(username, {
      range: "year",
      count: 50,
    });
    const activityRes = await listenbrainz.getUserListeningActivity(username, {
      range: "year",
    });

    const rawArtists = (artistsRes?.payload?.artists || []).filter((entry) => entry?.artist_name);
    const artistKeys = rawArtists.map((entry) => normalizeMatch(entry.artist_name)).filter(Boolean);
    const topArtist = rawArtists[0]?.artist_name?.trim() || "";
    const buckets = activityRes?.payload?.listening_activity || [];
    const activityTotal = buckets.reduce((sum, bucket) => sum + Number(bucket?.listen_count || 0), 0);
    const artistsSum = rawArtists.reduce((sum, entry) => sum + Number(entry?.listen_count || 0), 0);
    const totalListens = activityTotal || artistsSum;

    const summary = {
      hasData: totalListens > 0 || artistKeys.length > 0,
      year: prevYear,
      totalListens,
      topArtist,
      artistKeys,
    };
    setCache(cacheKey, summary, CACHE_TTL_CLOSED);
    return summary;
  } catch (err) {
    if (err?.status === 404) throw err;
    return null;
  }
}

function resolveBreakoutArtist(currentArtists, lastYearSummary) {
  if (!lastYearSummary?.hasData || !Array.isArray(lastYearSummary.artistKeys) || !lastYearSummary.artistKeys.length) {
    return null;
  }
  const previousSet = new Set(lastYearSummary.artistKeys);
  const candidates = (currentArtists || []).slice(0, 5);
  for (let idx = 0; idx < candidates.length; idx++) {
    const entry = candidates[idx];
    const normalized = normalizeMatch(entry?.title);
    if (normalized && !previousSet.has(normalized)) {
      return { entry, rank: idx + 1 };
    }
  }
  return null;
}

function buildRecapSlides({
  username,
  wrappedRecord,
  genres,
  obsessionCover,
  lastYearSummary,
  breakoutArtist,
  palettes,
  slideAudioMap,
}) {
  const year = wrappedRecord.year || new Date().getFullYear();
  const stats = wrappedRecord.stats;
  const heroArtistCover = customArtistImage || wrappedRecord.artists[0]?.cover || "";
  const recapSlides = [];

  const collagePool = Array.from(
    new Set(
      [
        ...wrappedRecord.albums.map((entry) => entry.cover),
        ...wrappedRecord.tracks.map((entry) => entry.cover),
        ...wrappedRecord.artists.map((entry) => entry.cover),
        heroArtistCover,
      ].filter(Boolean)
    )
  );

  const tilesPerRow = 5;
  const rowCount = 4;
  const collageRowsHtml = collagePool.length
    ? Array.from({ length: rowCount }, (_, rowIdx) => {
        const tilesHtml = Array.from({ length: tilesPerRow }, (_, colIdx) => {
          const coverSrc = collagePool[(rowIdx * tilesPerRow + colIdx) % collagePool.length];
          return `<div class="stage-collage-tile"><img src="${escapeHtml(coverSrc)}" alt="" /></div>`;
        }).join("");
        return `<div class="stage-collage-row">${tilesHtml}</div>`;
      }).join("")
    : "";

  recapSlides.push({
    id: "intro",
    palette: DEFAULT_STAGE_MESH,
    audioEntry: slideAudioMap.intro,
    renderHtml: (direction) => `
      <div class="stage-slide" data-dir="${direction}">
        <div class="stage-intro-layout">
          ${collageRowsHtml ? `<div class="stage-intro-visual" aria-hidden="true"><div class="stage-collage-wall">${collageRowsHtml}</div></div>` : ""}
          <div class="stage-intro-copy">
            <span class="stage-eyebrow stage-stagger" style="--stagger: 0ms">LISTENBRAINZ · YEAR IN MUSIC</span>
            <div class="stage-colossal-year stage-stagger" style="--stagger: 70ms">${year}</div>
            <div class="stage-colossal-word stage-stagger" style="--stagger: 130ms">Wrapped<span class="logo-dot">.</span></div>
            <div class="stage-intro-meta stage-stagger" style="--stagger: 200ms">
              <span class="stage-intro-user">@${escapeHtml(username)}</span>
            </div>
          </div>
        </div>
      </div>
    `,
  });

  recapSlides.push({
    id: "minutes",
    palette: TIME_STAGE_MESH,
    audioEntry: slideAudioMap.minutes,
    renderHtml: (direction) => `
      <div class="stage-slide" data-dir="${direction}">
        <div class="stage-split-layout">
          <div class="stage-visual-col stage-stagger" style="--stagger: 40ms">
            <div class="stage-ring-outer">
              <div class="stage-ring-mid">
                <div class="stage-ring-core">
                  <span class="stage-ring-number">${escapeHtml(stats.minutes)}</span>
                  <span class="stage-ring-unit">minutes</span>
                </div>
              </div>
            </div>
          </div>
          <div class="stage-copy-col">
            <span class="stage-eyebrow stage-stagger" style="--stagger: 0ms">YOUR LISTENING CLUB</span>
            <h2 class="stage-display-title stage-stagger" style="--stagger: 90ms">${escapeHtml(stats.club || "Listener Club")}</h2>
            <p class="stage-display-sub stage-stagger" style="--stagger: 150ms">Your soundtrack across ${year}.</p>
            <div class="stage-metrics-strip stage-stagger" style="--stagger: 210ms">
              <div class="stage-metric-card">
                <span class="stage-metric-val">${formatNumber(stats.totalHours)}</span>
                <span class="stage-metric-lbl">Hours</span>
              </div>
              <div class="stage-metric-card">
                <span class="stage-metric-val">${escapeHtml(stats.listens)}</span>
                <span class="stage-metric-lbl">Listens</span>
              </div>
              <div class="stage-metric-card">
                <span class="stage-metric-val">${escapeHtml(stats.dailyAvg)}</span>
                <span class="stage-metric-lbl">Daily Avg</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    `,
  });

  if (lastYearSummary?.hasData && lastYearSummary.totalListens > 0 && stats.totalListens > 0) {
    const prevYear = lastYearSummary.year;
    const prevListens = lastYearSummary.totalListens;
    const currListens = stats.totalListens;
    const maxListens = Math.max(prevListens, currListens, 1);
    const prevHeightPct = Math.max(24, Math.round((prevListens / maxListens) * 100));
    const currHeightPct = Math.max(24, Math.round((currListens / maxListens) * 100));
    const rawDeltaPct = Math.round(((currListens - prevListens) / prevListens) * 100);
    const deltaHeadline = rawDeltaPct > 0
      ? `+${rawDeltaPct}%`
      : rawDeltaPct < 0
        ? `${rawDeltaPct}%`
        : "Same pace";
    const deltaSub = rawDeltaPct > 0
      ? `More plays than ${prevYear}.`
      : rawDeltaPct < 0
        ? `A quieter year than ${prevYear}.`
        : `Right on track with ${prevYear}.`;

    const currTopArtist = wrappedRecord.artists[0]?.title || "";
    const prevTopArtist = lastYearSummary.topArtist || "";
    const sameLeader = Boolean(
      currTopArtist &&
        prevTopArtist &&
        normalizeMatch(currTopArtist) === normalizeMatch(prevTopArtist)
    );
    const leaderCardHtml = currTopArtist && prevTopArtist
      ? `
        <div class="stage-compare-callout stage-stagger" style="--stagger: 220ms">
          <span class="stage-metric-lbl">${sameLeader ? `Still #1 since ${prevYear}` : "New #1 Artist"}</span>
          <strong class="stage-compare-leader">${escapeHtml(currTopArtist)}</strong>
          ${sameLeader ? "" : `<span class="stage-compare-prev">Took over from ${escapeHtml(prevTopArtist)}</span>`}
        </div>
      `
      : "";

    recapSlides.push({
      id: "comparison",
      palette: COMPARE_STAGE_MESH,
      audioEntry: slideAudioMap.comparison,
      renderHtml: (direction) => `
        <div class="stage-slide" data-dir="${direction}">
          <div class="stage-split-layout">
            <div class="stage-visual-col">
              <div class="stage-compare-pillars">
                <div class="stage-compare-col">
                  <span class="stage-compare-count stage-stagger" style="--stagger: 120ms">${formatNumber(prevListens)}</span>
                  <div class="stage-compare-pillar is-prev" style="height: ${prevHeightPct}%; --bar-delay: 80ms">
                    <span class="stage-compare-year">${prevYear}</span>
                  </div>
                </div>
                <div class="stage-compare-col">
                  <span class="stage-compare-count stage-stagger" style="--stagger: 200ms">${formatNumber(currListens)}</span>
                  <div class="stage-compare-pillar is-curr" style="height: ${currHeightPct}%; --bar-delay: 160ms">
                    <span class="stage-compare-year">${year}</span>
                  </div>
                </div>
              </div>
            </div>
            <div class="stage-copy-col">
              <span class="stage-eyebrow stage-stagger" style="--stagger: 0ms">${prevYear} → ${year}</span>
              <h2 class="stage-display-title stage-stagger" style="--stagger: 85ms">${escapeHtml(deltaHeadline)}</h2>
              <p class="stage-display-sub stage-stagger" style="--stagger: 150ms">${escapeHtml(deltaSub)}</p>
              ${leaderCardHtml}
            </div>
          </div>
        </div>
      `,
    });
  }

  if (genres && genres.length > 0) {
    const visibleGenres = genres.slice(0, 5);
    const leadGenre = visibleGenres[0];
    const maxPct = Math.max(...visibleGenres.map((entry) => entry.pct), 1);
    const columnsHtml = visibleGenres
      .map((genreEntry, idx) => {
        const rank = idx + 1;
        const heightPct = Math.round(32 + (genreEntry.pct / maxPct) * 62);
        const rankClass = rank === 1 ? " is-rank-1" : rank === 2 ? " is-rank-2" : "";
        const delayMs = 90 + idx * 70;
        return `
          <div class="stage-monument-col${rankClass}">
            <span class="stage-monument-pct stage-stagger" style="--stagger: ${delayMs + 120}ms">${genreEntry.pct}%</span>
            <div class="stage-monument-bar" style="height: ${heightPct}%; --bar-delay: ${delayMs}ms">
              <span class="stage-monument-rank">#${rank}</span>
              <span class="stage-monument-name">${escapeHtml(genreEntry.name)}</span>
            </div>
          </div>
        `;
      })
      .join("");

    recapSlides.push({
      id: "genres",
      palette: GENRES_STAGE_MESH,
      audioEntry: slideAudioMap.genres,
      renderHtml: (direction) => `
        <div class="stage-slide" data-dir="${direction}">
          <div class="stage-genres-layout">
            <div class="stage-copy-col">
              <span class="stage-eyebrow stage-stagger" style="--stagger: 0ms">TOP GENRES</span>
              <h2 class="stage-display-title stage-stagger" style="--stagger: 80ms">${escapeHtml(leadGenre.name)}</h2>
              <p class="stage-display-sub stage-stagger" style="--stagger: 150ms">Led your rotation at ${leadGenre.pct}% of the year.</p>
            </div>
            <div class="stage-genres-monument" style="--genre-cols: ${visibleGenres.length}">
              ${columnsHtml}
            </div>
          </div>
        </div>
      `,
    });
  }

  if (stats.obsessionTrack) {
    const streakDays = Number(stats.obsessionDays || 0);
    const obsessionPlays = Number(stats.obsessionPlays || 0);

    recapSlides.push({
      id: "obsession",
      palette: palettes.obsession,
      audioEntry: slideAudioMap.obsession,
      renderHtml: (direction) => `
        <div class="stage-slide" data-dir="${direction}">
          <div class="stage-split-layout">
            <div class="stage-visual-col stage-stagger" style="--stagger: 50ms">
              <div class="stage-sleeve-vinyl">
                <div class="stage-album-sleeve">
                  ${obsessionCover ? `<img src="${escapeHtml(obsessionCover)}" alt="" />` : ""}
                </div>
                ${renderVinylDiscMarkup(obsessionCover)}
              </div>
            </div>
            <div class="stage-copy-col">
              <span class="stage-eyebrow stage-stagger" style="--stagger: 0ms">YEARLY OBSESSION</span>
              <h2 class="stage-display-title stage-stagger" style="--stagger: 90ms">${escapeHtml(cleanReportTitle(stats.obsessionTrack))}</h2>
              ${stats.obsessionArtist ? `<p class="stage-display-sub stage-stagger" style="--stagger: 145ms">${escapeHtml(stats.obsessionArtist)}</p>` : ""}
              <div class="stage-metrics-strip stage-stagger" style="--stagger: 210ms">
                ${streakDays > 1 ? `
                  <div class="stage-metric-card">
                    <span class="stage-metric-val">${formatNumber(streakDays)}</span>
                    <span class="stage-metric-lbl">Days Streak</span>
                  </div>
                ` : ""}
                <div class="stage-metric-card">
                  <span class="stage-metric-val">${obsessionPlays > 0 ? formatNumber(obsessionPlays) : "—"}</span>
                  <span class="stage-metric-lbl">Total Plays</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      `,
    });
  }

  if (wrappedRecord.artists.length > 0) {
    const leadArtist = wrappedRecord.artists[0];
    recapSlides.push({
      id: "artists",
      palette: palettes.artist,
      audioEntry: slideAudioMap.artists,
      renderHtml: (direction) => `
        <div class="stage-slide" data-dir="${direction}">
          <div class="stage-ranking-layout">
            <div class="stage-lead-showcase">
              <span class="stage-eyebrow stage-stagger" style="--stagger: 0ms">TOP ARTISTS</span>
              <div class="stage-artist-halo stage-stagger" style="--stagger: 65ms">
                <div class="stage-artist-portrait">
                  ${heroArtistCover ? `<img src="${escapeHtml(heroArtistCover)}" alt="" />` : ""}
                </div>
              </div>
              <div class="stage-lead-meta stage-stagger" style="--stagger: 130ms">
                <span class="stage-lead-rank">#1 Artist</span>
                <h2 class="stage-lead-name">${escapeHtml(leadArtist.title)}</h2>
                <span class="stage-lead-sub">${formatNumber(leadArtist.plays)} plays</span>
              </div>
            </div>
            ${renderTopTenListMarkup(wrappedRecord.artists, { roundMedia: true, showSubtitle: false })}
          </div>
        </div>
      `,
    });
  }

  if (breakoutArtist) {
    const breakoutEntry = breakoutArtist.entry;
    const breakoutCover =
      breakoutArtist.rank === 1 && customArtistImage
        ? customArtistImage
        : breakoutEntry.cover || "";
    const prevYear = lastYearSummary?.year || year - 1;

    recapSlides.push({
      id: "breakout",
      palette: palettes.breakout,
      audioEntry: slideAudioMap.breakout,
      renderHtml: (direction) => `
        <div class="stage-slide" data-dir="${direction}">
          <div class="stage-split-layout">
            <div class="stage-visual-col stage-stagger" style="--stagger: 50ms">
              <div class="stage-artist-halo">
                <div class="stage-artist-portrait">
                  ${breakoutCover ? `<img src="${escapeHtml(breakoutCover)}" alt="" />` : ""}
                </div>
              </div>
            </div>
            <div class="stage-copy-col">
              <span class="stage-eyebrow stage-stagger" style="--stagger: 0ms">BREAKOUT ARTIST</span>
              <h2 class="stage-display-title stage-stagger" style="--stagger: 90ms">${escapeHtml(breakoutEntry.title)}</h2>
              <p class="stage-display-sub stage-stagger" style="--stagger: 145ms">Not in your ${prevYear} top 50, straight to #${breakoutArtist.rank}.</p>
              <div class="stage-metrics-strip stage-stagger" style="--stagger: 210ms">
                <div class="stage-metric-card">
                  <span class="stage-metric-val">#${breakoutArtist.rank}</span>
                  <span class="stage-metric-lbl">In ${year}</span>
                </div>
                <div class="stage-metric-card">
                  <span class="stage-metric-val">${formatNumber(breakoutEntry.plays)}</span>
                  <span class="stage-metric-lbl">Plays</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      `,
    });
  }

  if (wrappedRecord.albums.length > 0) {
    const leadAlbum = wrappedRecord.albums[0];
    recapSlides.push({
      id: "albums",
      palette: palettes.album,
      audioEntry: slideAudioMap.albums,
      renderHtml: (direction) => `
        <div class="stage-slide" data-dir="${direction}">
          <div class="stage-ranking-layout">
            <div class="stage-lead-showcase">
              <span class="stage-eyebrow stage-stagger" style="--stagger: 0ms">TOP ALBUMS</span>
              <div class="stage-sleeve-vinyl stage-stagger" style="--stagger: 65ms">
                <div class="stage-album-sleeve">
                  ${leadAlbum.cover ? `<img src="${escapeHtml(leadAlbum.cover)}" alt="" />` : ""}
                </div>
                ${renderVinylDiscMarkup(leadAlbum.cover)}
              </div>
              <div class="stage-lead-meta stage-stagger" style="--stagger: 130ms">
                <span class="stage-lead-rank">#1 Album</span>
                <h2 class="stage-lead-name">${escapeHtml(cleanReportTitle(leadAlbum.title))}</h2>
                <span class="stage-lead-sub">${escapeHtml(leadAlbum.subtitle)} · ${formatNumber(leadAlbum.plays)} plays</span>
              </div>
            </div>
            ${renderTopTenListMarkup(wrappedRecord.albums, { showSubtitle: true })}
          </div>
        </div>
      `,
    });
  }

  if (wrappedRecord.tracks.length > 0) {
    const leadSong = wrappedRecord.tracks[0];
    recapSlides.push({
      id: "songs",
      palette: palettes.song,
      audioEntry: slideAudioMap.songs,
      renderHtml: (direction) => `
        <div class="stage-slide" data-dir="${direction}">
          <div class="stage-ranking-layout">
            <div class="stage-lead-showcase">
              <span class="stage-eyebrow stage-stagger" style="--stagger: 0ms">TOP SONGS</span>
              <div class="stage-turntable-hero stage-stagger" style="--stagger: 65ms">
                <div class="stage-turntable-glow"></div>
                ${renderVinylDiscMarkup(leadSong.cover)}
              </div>
              <div class="stage-lead-meta stage-stagger" style="--stagger: 130ms">
                <span class="stage-lead-rank">#1 Song of ${year}</span>
                <h2 class="stage-lead-name">${escapeHtml(cleanReportTitle(leadSong.title))}</h2>
                <span class="stage-lead-sub">${escapeHtml(leadSong.subtitle)} · ${formatNumber(leadSong.plays)} plays</span>
              </div>
            </div>
            ${renderTopTenListMarkup(wrappedRecord.tracks, { showSubtitle: true })}
          </div>
        </div>
      `,
    });
  }

  const topArtist = wrappedRecord.artists[0];
  const topTrack = wrappedRecord.tracks[0];
  const topAlbum = wrappedRecord.albums[0];

  const renderEditorialTopThree = (entries, cleanNames = false) =>
    entries
      .slice(0, 3)
      .map(
        (entry, idx) => `
          <div class="stage-finale-row">
            <span class="stage-finale-rank">${idx + 1}</span>
            <span class="stage-finale-name">${escapeHtml(cleanNames ? cleanReportTitle(entry.title) : entry.title)}</span>
          </div>
        `
      )
      .join("");

  const renderEditorialGenres = (genreList) =>
    (genreList || [])
      .slice(0, 3)
      .map(
        (entry, idx) => `
          <div class="stage-finale-row">
            <span class="stage-finale-rank">${idx + 1}</span>
            <span class="stage-finale-name">${escapeHtml(entry.name)}</span>
            <span class="stage-finale-pct">${entry.pct}%</span>
          </div>
        `
      )
      .join("");

  const finaleCoversHtml = [
    heroArtistCover ? `<div class="stage-finale-thumb is-round is-tilt-1"><img src="${escapeHtml(heroArtistCover)}" alt="" /></div>` : "",
    topTrack?.cover ? `<div class="stage-finale-thumb is-tilt-2"><img src="${escapeHtml(topTrack.cover)}" alt="" /></div>` : "",
    topAlbum?.cover ? `<div class="stage-finale-thumb is-tilt-3"><img src="${escapeHtml(topAlbum.cover)}" alt="" /></div>` : "",
  ]
    .filter(Boolean)
    .join("");

  recapSlides.push({
    id: "recap",
    palette: FINALE_STAGE_MESH,
    audioEntry: slideAudioMap.recap,
    renderHtml: (direction) => `
      <div class="stage-slide" data-dir="${direction}">
        <div class="stage-finale-poster">
          <div class="stage-finale-hero">
            <span class="stage-eyebrow stage-stagger" style="--stagger: 0ms">${year} WRAPPED</span>
            <h2 class="stage-display-title stage-stagger" style="--stagger: 70ms">@${escapeHtml(username)}</h2>
            <p class="stage-display-sub stage-stagger" style="--stagger: 120ms">${escapeHtml(stats.minutes)} minutes · ${escapeHtml(stats.club || "Listener Club")}</p>
            ${finaleCoversHtml ? `<div class="stage-finale-trio stage-stagger" style="--stagger: 175ms">${finaleCoversHtml}</div>` : ""}
            <div class="stage-finale-cta stage-stagger" style="--stagger: 230ms">
              <button type="button" class="stage-primary-pill" data-stage-action="close">
                <span>View Summary</span>
                <animate-icons name="arrow-right" size="19"></animate-icons>
              </button>
            </div>
          </div>

          <div class="stage-finale-columns">
            <div class="stage-finale-block stage-stagger" style="--stagger: 100ms">
              <span class="stage-eyebrow">Top Artists</span>
              <div class="stage-finale-list">${renderEditorialTopThree(wrappedRecord.artists, false) || `<span class="stage-topten-sub">—</span>`}</div>
            </div>

            <div class="stage-finale-block stage-stagger" style="--stagger: 150ms">
              <span class="stage-eyebrow">Top Songs</span>
              <div class="stage-finale-list">${renderEditorialTopThree(wrappedRecord.tracks, true) || `<span class="stage-topten-sub">—</span>`}</div>
            </div>

            <div class="stage-finale-block stage-stagger" style="--stagger: 200ms">
              <span class="stage-eyebrow">Top Albums</span>
              <div class="stage-finale-list">${renderEditorialTopThree(wrappedRecord.albums, true) || `<span class="stage-topten-sub">—</span>`}</div>
            </div>

            <div class="stage-finale-block stage-stagger" style="--stagger: 250ms">
              <span class="stage-eyebrow">Top Genres</span>
              <div class="stage-finale-list">${renderEditorialGenres(genres) || `<span class="stage-topten-sub">${escapeHtml(stats.vibe || "Eclectic")}</span>`}</div>
            </div>
          </div>
        </div>
      </div>
    `,
  });

  return recapSlides;
}

async function prepareRecapPresentation(username, wrappedRecord, onStageStatus) {
  if (preparedRecap && preparedRecap.record === wrappedRecord) {
    return preparedRecap;
  }

  let pendingHistoryResume = null;
  if (!wrappedRecord.isEnriched) {
    activeEnrichAbort?.abort();
    activeEnrichAbort = null;
    const windowInfo = getYearWindow();
    const estimatedTotalPages = Math.max(
      1,
      Math.min(MAX_WRAPPED_PAGES, Math.ceil((wrappedRecord.stats.totalListens || 0) / LISTENS_PAGE_SIZE))
    );
    const preloadTargetPages = Math.min(PRELOAD_HISTORY_PAGES, estimatedTotalPages);

    try {
      const scanResult = await fetchYearListens(username, windowInfo.startTs, windowInfo.endTs, {
        knownTotal: wrappedRecord.stats.totalListens || 0,
        maxPages: PRELOAD_HISTORY_PAGES,
        onProgress: (page) => {
          const ratio = 0.44 + (Math.min(page, preloadTargetPages) / preloadTargetPages) * 0.18;
          onStageStatus?.("Analyzing listening streaks", ratio);
        },
      });
      const aggregated = aggregateListens(scanResult.listens, windowInfo.elapsedDays);
      applyAggregatedHistory(wrappedRecord, aggregated, scanResult.completed);
      if (scanResult.completed) {
        wrappedRecord.isEnriched = true;
      } else {
        pendingHistoryResume = scanResult;
      }
      persistWrappedCache(username, wrappedRecord);
      updateStatsDom(wrappedRecord);
    } catch (err) {
      if (err?.status === 404) throw err;
    }
  }

  onStageStatus?.("Resolving genres & artwork", 0.66);
  const currentYear = wrappedRecord.year || new Date().getFullYear();
  const [genres, lastYearSummary, , , , obsessionCover] = await Promise.all([
    ensureTopGenres(wrappedRecord, username, { onlyOfficialGenres: true }),
    fetchLastYearSummary(username, currentYear),
    ensureTopFiveCovers("top_artists", wrappedRecord, username, 10),
    ensureTopFiveCovers("top_songs", wrappedRecord, username, 10),
    ensureTopAlbumCovers(wrappedRecord, username, 10),
    wrappedRecord.stats.obsessionTrack
      ? ensureObsessionCover(wrappedRecord, username)
      : Promise.resolve(""),
  ]);

  const breakoutArtist = resolveBreakoutArtist(wrappedRecord.artists, lastYearSummary);

  onStageStatus?.("Loading Top 10 audio previews", 0.78);
  const topTenTracks = wrappedRecord.tracks.slice(0, 10);
  const obsessionTitle = wrappedRecord.stats.obsessionTrack;
  const obsessionArtist = wrappedRecord.stats.obsessionArtist;
  const obsessionInTopTen = topTenTracks.some(
    (entry) =>
      obsessionTitle &&
      entry.title.toLowerCase() === obsessionTitle.toLowerCase() &&
      entry.subtitle.toLowerCase() === obsessionArtist.toLowerCase()
  );

  const [rawTopTenPreviews, rawObsessionPreview, fallbackArtistPreview] = await Promise.all([
    Promise.all(
      topTenTracks.map((trackEntry) => resolveTrackPreviewUrl(trackEntry.title, trackEntry.subtitle))
    ),
    obsessionTitle && !obsessionInTopTen
      ? resolveTrackPreviewUrl(obsessionTitle, obsessionArtist)
      : Promise.resolve(""),
    !topTenTracks.length && wrappedRecord.artists[0]
      ? resolveArtistPreviewUrl(wrappedRecord.artists[0].title)
      : Promise.resolve(""),
  ]);

  const heroArtistCover = customArtistImage || wrappedRecord.artists[0]?.cover || "";
  const leadAlbumCover = wrappedRecord.albums[0]?.cover || "";
  const leadSongCover = wrappedRecord.tracks[0]?.cover || "";
  const breakoutCover = breakoutArtist
    ? (breakoutArtist.rank === 1 && customArtistImage ? customArtistImage : breakoutArtist.entry.cover || "")
    : "";

  const secondaryImages = new Set();
  wrappedRecord.artists.slice(1, 10).forEach((entry) => entry.cover && secondaryImages.add(entry.cover));
  wrappedRecord.albums.slice(1, 10).forEach((entry) => entry.cover && secondaryImages.add(entry.cover));
  wrappedRecord.tracks.slice(1, 10).forEach((entry) => entry.cover && secondaryImages.add(entry.cover));

  const uniqueRawPreviews = Array.from(
    new Set([...rawTopTenPreviews, rawObsessionPreview, fallbackArtistPreview].filter(Boolean))
  );

  onStageStatus?.("Caching covers & Top 10 previews", 0.88);
  const [
    artistPalette,
    breakoutPalette,
    albumPalette,
    songPalette,
    obsessionPalette,
    cachedPreviewResults,
  ] = await Promise.all([
    preloadSlideImage(heroArtistCover, { extractPalette: true, variant: "flare" }),
    breakoutCover
      ? preloadSlideImage(breakoutCover, { extractPalette: true, variant: "drift" })
      : Promise.resolve(DEFAULT_STAGE_MESH),
    preloadSlideImage(leadAlbumCover, { extractPalette: true, variant: "drift" }),
    preloadSlideImage(leadSongCover, { extractPalette: true, variant: "aurora" }),
    preloadSlideImage(obsessionCover, { extractPalette: true, variant: "horizon" }),
    Promise.all(
      uniqueRawPreviews.map(async (rawUrl) => [rawUrl, await preloadAudioPreview(rawUrl)])
    ),
    ...Array.from(secondaryImages).map((imgUrl) => preloadSlideImage(imgUrl)),
  ]);

  const resolvedAudioByRaw = new Map(cachedPreviewResults);
  const previewPool = [];
  const seenPreviewSrc = new Set();

  topTenTracks.forEach((trackEntry, idx) => {
    const rawUrl = rawTopTenPreviews[idx];
    const cachedSrc = rawUrl ? resolvedAudioByRaw.get(rawUrl) : "";
    if (!cachedSrc || seenPreviewSrc.has(cachedSrc)) return;
    seenPreviewSrc.add(cachedSrc);
    const cleanTitle = cleanReportTitle(trackEntry.title);
    previewPool.push({
      src: cachedSrc,
      title: cleanTitle,
      artist: trackEntry.subtitle || "",
      album: trackEntry.releaseName || "",
      label: trackEntry.subtitle ? `${cleanTitle} · ${trackEntry.subtitle}` : cleanTitle,
    });
  });

  if (!previewPool.length && fallbackArtistPreview) {
    const cachedFallback = resolvedAudioByRaw.get(fallbackArtistPreview);
    if (cachedFallback) {
      previewPool.push({
        src: cachedFallback,
        title: wrappedRecord.artists[0]?.title || "",
        artist: wrappedRecord.artists[0]?.title || "",
        album: "",
        label: wrappedRecord.artists[0]?.title || "",
      });
    }
  }

  let obsessionAudioEntry = null;
  if (obsessionTitle) {
    if (obsessionInTopTen) {
      const topIdx = topTenTracks.findIndex(
        (entry) =>
          entry.title.toLowerCase() === obsessionTitle.toLowerCase() &&
          entry.subtitle.toLowerCase() === obsessionArtist.toLowerCase()
      );
      const rawMatch = topIdx >= 0 ? rawTopTenPreviews[topIdx] : "";
      const cachedMatch = rawMatch ? resolvedAudioByRaw.get(rawMatch) : "";
      if (cachedMatch) {
        const cleanObs = cleanReportTitle(obsessionTitle);
        obsessionAudioEntry = {
          src: cachedMatch,
          title: cleanObs,
          artist: obsessionArtist || "",
          album: wrappedRecord.stats.obsessionReleaseName || "",
          label: obsessionArtist ? `${cleanObs} · ${obsessionArtist}` : cleanObs,
        };
      }
    } else if (rawObsessionPreview) {
      const cachedObs = resolvedAudioByRaw.get(rawObsessionPreview);
      if (cachedObs) {
        const cleanObs = cleanReportTitle(obsessionTitle);
        obsessionAudioEntry = {
          src: cachedObs,
          title: cleanObs,
          artist: obsessionArtist || "",
          album: wrappedRecord.stats.obsessionReleaseName || "",
          label: obsessionArtist ? `${cleanObs} · ${obsessionArtist}` : cleanObs,
        };
        if (!seenPreviewSrc.has(cachedObs)) {
          previewPool.push(obsessionAudioEntry);
        }
      }
    }
  }

  const slideAudioMap = assignSlidePreviewTracks(
    previewPool,
    obsessionAudioEntry,
    wrappedRecord.artists[0]?.title || "",
    wrappedRecord.albums[0]?.title || "",
    breakoutArtist?.entry?.title || ""
  );

  const slides = buildRecapSlides({
    username,
    wrappedRecord,
    genres,
    obsessionCover,
    lastYearSummary,
    breakoutArtist,
    palettes: {
      artist: artistPalette,
      breakout: breakoutPalette,
      album: albumPalette,
      song: songPalette,
      obsession: obsessionPalette,
    },
    slideAudioMap,
  });

  onStageStatus?.("Ready", 1);

  preparedRecap = {
    record: wrappedRecord,
    slides,
    previewPool,
    hasAudio: previewPool.length > 0 || Boolean(obsessionAudioEntry?.src),
  };

  if (pendingHistoryResume && !wrappedRecord.isEnriched) {
    enrichWrappedWithHistory(username, wrappedRecord, {
      resumeState: pendingHistoryResume,
      showBanner: false,
    });
  }

  return preparedRecap;
}

function initStageController(username) {
  const stageOverlay = document.getElementById("wrappedStage");
  const loadingView = document.getElementById("stageViewLoading");
  const readyView = document.getElementById("stageViewReady");
  const slidesView = document.getElementById("stageViewSlides");
  const loaderIcon = document.getElementById("stageLoaderIcon");
  const loadTitleEl = document.getElementById("stageLoadTitle");
  const loadLabelEl = document.getElementById("stageLoadLabel");
  const loadTrackEl = document.getElementById("stageLoadTrack");
  const loadFillEl = document.getElementById("stageLoadFill");
  const errorActionsEl = document.getElementById("stageErrorActions");
  const stageRetryBtn = document.getElementById("stageRetryBtn");
  const readyYearEl = document.getElementById("stageReadyYear");
  const readyUserEl = document.getElementById("stageReadyUser");
  const stagePlayBtn = document.getElementById("stagePlayBtn");
  const stageSkipForeverBtn = document.getElementById("stageSkipForeverBtn");
  const trackBadgeEl = document.getElementById("stageTrackBadge");
  const trackLabelEl = document.getElementById("stageTrackLabel");
  const muteBtn = document.getElementById("stageMuteBtn");
  const closeBtn = document.getElementById("stageCloseBtn");
  const viewportEl = document.getElementById("stageViewport");
  const slideHostEl = document.getElementById("stageSlideHost");
  const hoverCursorEl = document.getElementById("stageHoverCursor");
  const hoverIconEl = document.getElementById("stageHoverIcon");

  if (!stageOverlay) return null;

  const createDeck = () => {
    const audioEl = new Audio();
    audioEl.preload = "auto";
    audioEl.loop = false;
    return audioEl;
  };

  const audioDecks = [createDeck(), createDeck()];
  const targetAudioVolume = 0.78;
  let activeDeckIndex = 0;
  let activeAudioSrc = "";
  let crossfadeToken = 0;
  let autoRotateTriggered = false;

  let activeRecap = null;
  let activeSlideIndex = 0;
  let isStageOpen = false;
  let isMuted = false;
  let hoverZoneDirection = "down";
  let wheelLockedUntil = 0;
  let touchStartMeta = null;

  const setMeshTheme = (palette = DEFAULT_STAGE_MESH) => {
    stageOverlay.style.setProperty("--stage-c1", palette.c1 || DEFAULT_STAGE_MESH.c1);
    stageOverlay.style.setProperty("--stage-c2", palette.c2 || DEFAULT_STAGE_MESH.c2);
    stageOverlay.style.setProperty("--stage-c3", palette.c3 || DEFAULT_STAGE_MESH.c3);
    stageOverlay.style.setProperty("--stage-c4", palette.c4 || DEFAULT_STAGE_MESH.c4);
    stageOverlay.setAttribute("data-mesh-variant", palette.variant || "aurora");
  };

  const setStagePanel = (panelName) => {
    if (loadingView) loadingView.hidden = panelName !== "loading";
    if (readyView) readyView.hidden = panelName !== "ready";
    if (slidesView) slidesView.hidden = panelName !== "playing";
    if (panelName !== "playing") {
      hoverCursorEl?.classList.remove("is-visible");
    }
  };

  const setStageLoadingState = ({
    title = "Preparing your Wrapped",
    label = "Fetching listening stats",
    ratio = 0.08,
    isError = false,
  }) => {
    setStagePanel("loading");
    setMeshTheme(DEFAULT_STAGE_MESH);
    if (loaderIcon) loaderIcon.style.display = isError ? "none" : "inline-flex";
    if (loadTitleEl) loadTitleEl.textContent = title;
    if (loadLabelEl) loadLabelEl.textContent = label;
    if (loadTrackEl) loadTrackEl.style.display = isError ? "none" : "block";
    if (loadFillEl) {
      const clampedPct = Math.round(Math.max(0.06, Math.min(1, ratio)) * 100);
      loadFillEl.style.width = `${clampedPct}%`;
    }
    if (errorActionsEl) errorActionsEl.hidden = !isError;
  };

  const syncMuteButtonIcon = () => {
    const iconEl = muteBtn?.querySelector("animate-icons");
    if (iconEl) {
      iconEl.setAttribute("name", isMuted ? "volume-x" : "volume-2");
    }
    muteBtn?.setAttribute("aria-label", isMuted ? "Unmute audio" : "Mute audio");
  };

  const updateTrackBadge = (labelText) => {
    if (!trackBadgeEl || !trackLabelEl) return;
    if (labelText && !isMuted) {
      trackLabelEl.textContent = labelText;
      trackBadgeEl.hidden = false;
    } else {
      trackBadgeEl.hidden = true;
    }
  };

  const primeDecksFromGesture = () => {
    audioDecks.forEach((deck) => {
      if (!deck.getAttribute("src")) {
        deck.src = SILENT_WAV_URI;
      }
      deck.muted = false;
      deck.volume = 0;
      const attempt = deck.play();
      if (attempt && typeof attempt.then === "function") {
        attempt
          .then(() => {
            if (!activeAudioSrc) {
              deck.pause();
            }
          })
          .catch(() => {});
      }
    });
  };

  const stopAllAudio = async () => {
    crossfadeToken += 1;
    const token = crossfadeToken;
    activeAudioSrc = "";
    const startVolumes = audioDecks.map((deck) => (deck.paused ? 0 : deck.volume));
    const hasPlayingDeck = audioDecks.some((deck) => !deck.paused && deck.volume > 0.01);

    if (hasPlayingDeck) {
      await new Promise((resolve) => {
        const startTs = performance.now();
        const step = (now) => {
          if (token !== crossfadeToken) {
            resolve();
            return;
          }
          const t = Math.min(1, (now - startTs) / 220);
          audioDecks.forEach((deck, idx) => {
            deck.volume = Math.max(0, startVolumes[idx] * (1 - t));
          });
          if (t < 1) {
            requestAnimationFrame(step);
          } else {
            resolve();
          }
        };
        requestAnimationFrame(step);
      });
    }

    if (token === crossfadeToken) {
      audioDecks.forEach((deck) => {
        deck.pause();
        deck.removeAttribute("src");
      });
    }
  };

  const crossfadeToAudioEntry = async (audioEntry) => {
    if (!audioEntry?.src) {
      updateTrackBadge("");
      await stopAllAudio();
      return;
    }

    updateTrackBadge(audioEntry.label);

    if (activeAudioSrc === audioEntry.src) {
      const currentDeck = audioDecks[activeDeckIndex];
      currentDeck.muted = isMuted;
      if (currentDeck.paused) {
        currentDeck.volume = isMuted ? 0 : targetAudioVolume;
        currentDeck.play().catch(() => {});
      }
      return;
    }

    crossfadeToken += 1;
    const token = crossfadeToken;
    const outgoingDeck = audioDecks[activeDeckIndex];
    const nextDeckIndex = activeDeckIndex === 0 ? 1 : 0;
    const incomingDeck = audioDecks[nextDeckIndex];
    activeDeckIndex = nextDeckIndex;
    activeAudioSrc = audioEntry.src;
    autoRotateTriggered = false;

    const outgoingStartVol = outgoingDeck.paused ? 0 : outgoingDeck.volume;

    incomingDeck.pause();
    incomingDeck.src = audioEntry.src;
    incomingDeck.muted = isMuted;
    incomingDeck.volume = 0;

    if (incomingDeck.readyState >= 1) {
      seekPastIntro(incomingDeck);
    } else {
      incomingDeck.addEventListener("loadedmetadata", () => seekPastIntro(incomingDeck), { once: true });
    }

    try {
      await incomingDeck.play();
    } catch {
      return;
    }

    if (token !== crossfadeToken) return;

    const startTs = performance.now();
    const stepCrossfade = (now) => {
      if (token !== crossfadeToken) return;
      const progress = Math.min(1, (now - startTs) / CROSSFADE_DURATION_MS);
      const smoothIn = Math.sin((progress * Math.PI) / 2);
      const smoothOut = Math.cos((progress * Math.PI) / 2);

      incomingDeck.volume = isMuted ? 0 : Math.min(1, targetAudioVolume * smoothIn);
      if (!outgoingDeck.paused) {
        outgoingDeck.volume = isMuted ? 0 : Math.max(0, outgoingStartVol * smoothOut);
      }

      if (progress < 1) {
        requestAnimationFrame(stepCrossfade);
      } else {
        outgoingDeck.pause();
        outgoingDeck.volume = 0;
      }
    };

    requestAnimationFrame(stepCrossfade);
  };

  function seekPastIntro(deck) {
    try {
      if (Number.isFinite(deck.duration) && deck.duration > 12) {
        deck.currentTime = 1.6;
      }
    } catch {
    }
  }

  const rotateToNextPoolTrack = () => {
    if (!activeRecap || !isStageOpen || slidesView?.hidden) return;
    const pool = activeRecap.previewPool || [];
    if (!pool.length) return;
    if (pool.length === 1) {
      const currentDeck = audioDecks[activeDeckIndex];
      currentDeck.currentTime = 0;
      currentDeck.play().catch(() => {});
      autoRotateTriggered = false;
      return;
    }
    const currentIdx = pool.findIndex((entry) => entry.src === activeAudioSrc);
    const nextEntry = pool[(currentIdx + 1) % pool.length];
    if (nextEntry) {
      crossfadeToAudioEntry(nextEntry);
    }
  };

  audioDecks.forEach((deck, deckIdx) => {
    deck.addEventListener("timeupdate", () => {
      if (deckIdx !== activeDeckIndex || autoRotateTriggered || !isStageOpen) return;
      if (Number.isFinite(deck.duration) && deck.duration > 4 && deck.duration - deck.currentTime <= 1.3) {
        autoRotateTriggered = true;
        rotateToNextPoolTrack();
      }
    });
    deck.addEventListener("ended", () => {
      if (deckIdx !== activeDeckIndex || autoRotateTriggered || !isStageOpen) return;
      autoRotateTriggered = true;
      rotateToNextPoolTrack();
    });
  });

  const syncHoverCursorDirection = (clientY) => {
    if (!hoverCursorEl || !hoverIconEl || !activeRecap) return;
    const isUpperHalf = clientY < window.innerHeight * 0.45;
    const targetDir = isUpperHalf ? "up" : "down";
    const isAtEdge =
      (isUpperHalf && activeSlideIndex === 0) ||
      (!isUpperHalf && activeSlideIndex === activeRecap.slides.length - 1);

    hoverCursorEl.classList.toggle("is-edge-muted", isAtEdge);

    if (hoverZoneDirection !== targetDir) {
      hoverZoneDirection = targetDir;
      hoverIconEl.setAttribute("name", isUpperHalf ? "arrow-up" : "arrow-down");
      hoverIconEl.startAnimation?.();
    }
  };

  const goToSlide = (targetIndex, explicitDir = "") => {
    if (!activeRecap || !slideHostEl) return;
    if (targetIndex < 0 || targetIndex >= activeRecap.slides.length) return;
    const direction = explicitDir || (targetIndex >= activeSlideIndex ? "next" : "prev");
    activeSlideIndex = targetIndex;

    const activeSlide = activeRecap.slides[targetIndex];
    setMeshTheme(activeSlide.palette);
    slideHostEl.innerHTML = activeSlide.renderHtml(direction);
    viewportEl.scrollTop = 0;

    crossfadeToAudioEntry(activeSlide.audioEntry);
  };

  const startPlayback = (recapPayload) => {
    activeRecap = recapPayload;
    activeSlideIndex = 0;
    syncMuteButtonIcon();

    if (muteBtn) {
      muteBtn.hidden = !recapPayload.hasAudio;
    }

    setStagePanel("playing");
    goToSlide(0, "next");
  };

  const showStageOverlay = () => {
    isStageOpen = true;
    stageOverlay.hidden = false;
    stageOverlay.classList.remove("is-closing");
    document.body.classList.add("is-stage-locked");
  };

  const closeStageOverlay = async ({ openExportAfter = false } = {}) => {
    if (!isStageOpen && !document.documentElement.hasAttribute("data-stage-boot")) return;
    isStageOpen = false;
    hoverCursorEl?.classList.remove("is-visible");
    stageOverlay.classList.add("is-closing");
    document.documentElement.removeAttribute("data-stage-boot");
    document.body.classList.remove("is-stage-locked");
    setReportPendingState(false);

    await Promise.all([stopAllAudio(), waitDelay(340)]);
    stageOverlay.hidden = true;
    stageOverlay.classList.remove("is-closing");

    if (openExportAfter) {
      openExportSettingsModal?.();
    }
  };

  const showReadyScreen = (wrappedRecord) => {
    const year = wrappedRecord.year || new Date().getFullYear();
    if (readyYearEl) readyYearEl.textContent = `${year} WRAPPED`;
    if (readyUserEl) readyUserEl.textContent = `@${username}`;
    setMeshTheme(DEFAULT_STAGE_MESH);
    setStagePanel("ready");
    stagePlayBtn?.focus();
  };

  const toggleMuteState = () => {
    if (!activeRecap?.hasAudio) return;
    isMuted = !isMuted;
    audioDecks.forEach((deck, idx) => {
      deck.muted = isMuted;
      if (idx === activeDeckIndex && !deck.paused) {
        deck.volume = isMuted ? 0 : targetAudioVolume;
      }
    });
    syncMuteButtonIcon();
    const currentSlide = activeRecap.slides[activeSlideIndex];
    updateTrackBadge(currentSlide?.audioEntry?.label || "");
  };

  stagePlayBtn?.addEventListener("click", () => {
    if (!preparedRecap) return;
    primeDecksFromGesture();
    startPlayback(preparedRecap);
  });

  stageSkipForeverBtn?.addEventListener("click", () => {
    markIntroSkippedForever();
    closeStageOverlay();
  });

  muteBtn?.addEventListener("click", toggleMuteState);
  closeBtn?.addEventListener("click", () => closeStageOverlay());

  slidesView?.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch" || !hoverCursorEl || slidesView.hidden) return;
    hoverCursorEl.style.setProperty("--cursor-x", `${event.clientX}px`);
    hoverCursorEl.style.setProperty("--cursor-y", `${event.clientY}px`);

    const overInteractive = Boolean(event.target.closest("button, a, .stage-top-chrome"));
    if (overInteractive) {
      hoverCursorEl.classList.remove("is-visible");
      return;
    }

    hoverCursorEl.classList.add("is-visible");
    syncHoverCursorDirection(event.clientY);
  });

  slidesView?.addEventListener("pointerleave", () => {
    hoverCursorEl?.classList.remove("is-visible");
  });

  slideHostEl?.addEventListener("click", (event) => {
    const actionBtn = event.target.closest("[data-stage-action]");
    if (!actionBtn) return;
    event.stopPropagation();
    const action = actionBtn.getAttribute("data-stage-action");
    if (action === "export") {
      closeStageOverlay({ openExportAfter: true });
    } else if (action === "replay") {
      goToSlide(0, "prev");
    } else if (action === "close") {
      closeStageOverlay();
    }
  });

  viewportEl?.addEventListener("click", (event) => {
    if (!activeRecap || slidesView?.hidden) return;
    if (event.target.closest("button, a")) return;
    const isUpperHalf = event.clientY < window.innerHeight * 0.45;
    if (isUpperHalf) {
      if (activeSlideIndex > 0) {
        goToSlide(activeSlideIndex - 1, "prev");
        syncHoverCursorDirection(event.clientY);
      }
    } else if (activeSlideIndex < activeRecap.slides.length - 1) {
      goToSlide(activeSlideIndex + 1, "next");
      syncHoverCursorDirection(event.clientY);
    }
  });

  stageOverlay.addEventListener(
    "wheel",
    (event) => {
      if (!isStageOpen || slidesView?.hidden || !activeRecap) return;
      if (Math.abs(event.deltaY) < 22) return;

      const canScrollInside =
        viewportEl &&
        viewportEl.scrollHeight > viewportEl.clientHeight + 8 &&
        ((event.deltaY > 0 &&
          viewportEl.scrollTop + viewportEl.clientHeight < viewportEl.scrollHeight - 4) ||
          (event.deltaY < 0 && viewportEl.scrollTop > 4));
      if (canScrollInside) return;

      event.preventDefault();
      const now = performance.now();
      if (now < wheelLockedUntil) return;

      if (event.deltaY > 0 && activeSlideIndex < activeRecap.slides.length - 1) {
        wheelLockedUntil = now + WHEEL_LOCK_MS;
        goToSlide(activeSlideIndex + 1, "next");
      } else if (event.deltaY < 0 && activeSlideIndex > 0) {
        wheelLockedUntil = now + WHEEL_LOCK_MS;
        goToSlide(activeSlideIndex - 1, "prev");
      }
    },
    { passive: false }
  );

  viewportEl?.addEventListener(
    "touchstart",
    (event) => {
      if (!activeRecap || slidesView?.hidden) return;
      const touch = event.touches[0];
      if (!touch) return;
      touchStartMeta = {
        x: touch.clientX,
        y: touch.clientY,
        scrollTop: viewportEl.scrollTop,
      };
    },
    { passive: true }
  );

  viewportEl?.addEventListener(
    "touchend",
    (event) => {
      if (!touchStartMeta || !activeRecap || slidesView?.hidden) return;
      const meta = touchStartMeta;
      touchStartMeta = null;
      const touch = event.changedTouches[0];
      if (!touch) return;

      const deltaY = touch.clientY - meta.y;
      const deltaX = touch.clientX - meta.x;
      if (Math.abs(deltaY) < 46 || Math.abs(deltaY) < Math.abs(deltaX)) return;

      const atBottom =
        viewportEl.scrollTop + viewportEl.clientHeight >= viewportEl.scrollHeight - 6;
      const atTop = meta.scrollTop <= 6 && viewportEl.scrollTop <= 6;

      if (deltaY < 0 && atBottom && activeSlideIndex < activeRecap.slides.length - 1) {
        goToSlide(activeSlideIndex + 1, "next");
      } else if (deltaY > 0 && atTop && activeSlideIndex > 0) {
        goToSlide(activeSlideIndex - 1, "prev");
      }
    },
    { passive: true }
  );

  document.addEventListener("keydown", (event) => {
    if (!isStageOpen) return;
    if (event.key === "Escape") {
      event.preventDefault();
      closeStageOverlay();
      return;
    }
    if (slidesView?.hidden || !activeRecap) return;
    if (
      event.key === "ArrowDown" ||
      event.key === "PageDown" ||
      event.key === "ArrowRight" ||
      event.key === " "
    ) {
      event.preventDefault();
      if (activeSlideIndex < activeRecap.slides.length - 1) {
        goToSlide(activeSlideIndex + 1, "next");
      }
    } else if (
      event.key === "ArrowUp" ||
      event.key === "PageUp" ||
      event.key === "ArrowLeft"
    ) {
      event.preventDefault();
      if (activeSlideIndex > 0) {
        goToSlide(activeSlideIndex - 1, "prev");
      }
    } else if (event.key === "m" || event.key === "M") {
      event.preventDefault();
      toggleMuteState();
    }
  });

  return {
    openForInitialBoot: async () => {
      showStageOverlay();
      setStageLoadingState({
        title: "Preparing your Wrapped",
        label: "Fetching listening stats",
        ratio: 0.14,
      });

      const memoryKey = `${username.toLowerCase()}:${WRAPPED_RANGE}`;
      activeEnrichAbort?.abort();
      currentWrappedData = null;
      preparedRecap = null;
      setActionButtonsLocked(true);

      try {
        const { data: wrappedRecord } = await fetchWrappedData(username, {
          onProgressStep: (stepLabel, ratio) => {
            setStageLoadingState({
              title: "Preparing your Wrapped",
              label: stepLabel,
              ratio,
            });
          },
        });
        lastValidResults.set(memoryKey, wrappedRecord);
        applyWrappedToDom(wrappedRecord);
        setReportPendingState(false);
        scheduleActionButtonsUnlock(wrappedRecord);
        updateLoadingProgress({ visible: false });

        await prepareRecapPresentation(username, wrappedRecord, (stepLabel, ratio) => {
          setStageLoadingState({
            title: "Preparing your Wrapped",
            label: stepLabel,
            ratio,
          });
        });

        showReadyScreen(wrappedRecord);
      } catch (err) {
        if (err?.status === 404) {
          window.location.replace(`/wrapped/?not_found=${encodeURIComponent(username)}`);
          return;
        }
        setStageLoadingState({
          title: "Connection issue",
          label: formatListenBrainzError(err, username),
          isError: true,
        });
      }
    },
    launchFromResultsButton: async () => {
      if (!currentWrappedData) return;
      primeDecksFromGesture();
      showStageOverlay();

      if (preparedRecap && preparedRecap.record === currentWrappedData) {
        startPlayback(preparedRecap);
        return;
      }

      setStageLoadingState({
        title: "Preparing presentation",
        label: "Caching covers & Top 10 previews",
        ratio: 0.5,
      });

      try {
        const recapPayload = await prepareRecapPresentation(
          username,
          currentWrappedData,
          (stepLabel, ratio) => {
            setStageLoadingState({
              title: "Preparing presentation",
              label: stepLabel,
              ratio,
            });
          }
        );
        startPlayback(recapPayload);
      } catch (err) {
        setStageLoadingState({
          title: "Unable to load presentation",
          label: formatListenBrainzError(err, username),
          isError: true,
        });
      }
    },
    bindRetry: (onRetry) => {
      stageRetryBtn?.addEventListener("click", onRetry);
    },
  };
}

function initResultPage() {
  const report = document.getElementById("wrapped-report");
  if (!report) return;

  const params = new URLSearchParams(window.location.search);
  const username = (params.get("user") || "").trim();
  if (!username) {
    window.location.replace("/wrapped/");
    return;
  }

  activeUsername = username;
  addRecentUser("wrapped", username);
  document.getElementById("userDisplayName").textContent = username;

  const stageController = initStageController(username);

  document.getElementById("play-wrapped-btn")?.addEventListener("click", () => {
    stageController?.launchFromResultsButton();
  });

  document.getElementById("wrappedRetryBtn")?.addEventListener("click", () => {
    if (currentWrappedData && !currentWrappedData.isEnriched) {
      enrichWrappedWithHistory(activeUsername, currentWrappedData);
      return;
    }
    loadDirectResults(activeUsername);
  });

  stageController?.bindRetry(() => {
    if (currentWrappedData) {
      stageController.launchFromResultsButton();
      return;
    }
    stageController.openForInitialBoot();
  });

  initArtistImageUpload();
  initExportModal(username);

  if (isIntroSkippedForever()) {
    document.documentElement.removeAttribute("data-stage-boot");
    loadDirectResults(username);
  } else if (stageController) {
    stageController.openForInitialBoot();
  } else {
    loadDirectResults(username);
  }
}

function initPreviewSlideshow() {
  const deck = document.getElementById("wrappedPreviewDeck");
  if (!deck) return;
  const slides = Array.from(deck.querySelectorAll(".preview-slide"));
  if (slides.length < 2) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  let activeIndex = 0;
  setInterval(() => {
    slides[activeIndex].classList.remove("is-active");
    activeIndex = (activeIndex + 1) % slides.length;
    slides[activeIndex].classList.add("is-active");
  }, 3400);
}

document.addEventListener("DOMContentLoaded", () => {
  ensureStageNoiseTexture();
  initLandingForm();
  initPreviewSlideshow();
  initResultPage();
});
