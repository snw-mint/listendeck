const LB_BASE = "https://api.listenbrainz.org/1";
const LRCLIB_BASE = "https://lrclib.net/api";
const DEEZER_PROXY_BASE = "/api/deezer";
const DEEZER_DIRECT_BASE = "https://api.deezer.com";
const DEFAULT_TIMEOUT = 10000;
const LB_MIN_INTERVAL_MS = 1100;

let lbNextAllowedAt = 0;
let lbQueue = Promise.resolve();

function createAbortError(signal) {
  return signal?.reason || new DOMException("Aborted", "AbortError");
}

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(createAbortError(signal));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(createAbortError(signal));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function parseRateLimitResetMs(headers) {
  const resetIn = Number(headers.get("X-RateLimit-Reset-In"));
  if (Number.isFinite(resetIn) && resetIn > 0) {
    return Math.min(Math.max((resetIn + 0.5) * 1000, 1000), 15000);
  }
  return null;
}

function parseRetryAfter(headerValue, attempt, headers) {
  if (headerValue) {
    const seconds = Number(headerValue);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(Math.max(seconds * 1000, 1000), 15000);
    }
    const targetMs = Date.parse(headerValue);
    if (Number.isFinite(targetMs)) {
      const diff = targetMs - Date.now();
      if (diff > 0) return Math.min(diff, 15000);
    }
  }
  if (headers) {
    const resetMs = parseRateLimitResetMs(headers);
    if (resetMs) return resetMs;
  }
  return Math.min(2000 * (attempt + 1), 12000);
}

function isRetryableStatus(status) {
  return status === 408 || status === 429 || status >= 500;
}

function isRetryableError(err) {
  return err?.code === "TIMEOUT" || err instanceof TypeError || isRetryableStatus(err?.status);
}

function enqueueListenBrainz(task, signal) {
  const run = async () => {
    if (signal?.aborted) {
      throw createAbortError(signal);
    }
    const wait = lbNextAllowedAt - Date.now();
    if (wait > 0) {
      await sleep(wait, signal);
    }
    lbNextAllowedAt = Date.now() + LB_MIN_INTERVAL_MS;
    return task();
  };
  const next = lbQueue.then(run, run);
  lbQueue = next.catch(() => {});
  return next;
}

async function fetchJsonOnce(url, { timeout, paceListenBrainz, signal }) {
  const controller = new AbortController();
  let timedOut = false;
  const onExternalAbort = () => controller.abort();
  signal?.addEventListener("abort", onExternalAbort, { once: true });
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeout);

  try {
    const res = await fetch(url, { signal: controller.signal });
    if (paceListenBrainz) {
      const rawRemaining = res.headers.get("X-RateLimit-Remaining");
      const resetMs = parseRateLimitResetMs(res.headers);
      if (rawRemaining !== null && Number(rawRemaining) <= 2 && resetMs) {
        lbNextAllowedAt = Math.max(lbNextAllowedAt, Date.now() + resetMs);
      }
    }
    if (res.status === 204) {
      return { retry: false, value: null };
    }
    if (res.status === 429) {
      const error = new Error("HTTP 429");
      error.status = 429;
      return {
        retry: true,
        error,
        headers: res.headers,
        retryAfter: res.headers.get("Retry-After"),
      };
    }
    if (!res.ok) {
      const error = new Error(`HTTP ${res.status}`);
      error.status = res.status;
      throw error;
    }
    return { retry: false, value: await res.json() };
  } catch (err) {
    if (signal?.aborted) {
      throw createAbortError(signal);
    }
    if (timedOut) {
      const timeoutError = new Error("Request timeout");
      timeoutError.name = "TimeoutError";
      timeoutError.code = "TIMEOUT";
      throw timeoutError;
    }
    throw err;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onExternalAbort);
  }
}

async function requestJson(url, { timeout = DEFAULT_TIMEOUT, retries = 0, paceListenBrainz = false, signal } = {}) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const execute = () => fetchJsonOnce(url, { timeout, paceListenBrainz, signal });
      const result = paceListenBrainz
        ? await enqueueListenBrainz(execute, signal)
        : await execute();

      if (!result.retry) {
        return result.value;
      }

      const waitMs = parseRetryAfter(result.retryAfter, attempt, result.headers);
      if (paceListenBrainz) {
        lbNextAllowedAt = Math.max(lbNextAllowedAt, Date.now() + waitMs);
      }
      if (attempt >= retries) {
        throw result.error;
      }
      if (!paceListenBrainz) {
        await sleep(waitMs, signal);
      }
    } catch (err) {
      if (signal?.aborted || attempt >= retries || !isRetryableError(err)) {
        throw err;
      }
      const backoffMs = Math.min(1500 * (attempt + 1), 6000);
      await sleep(backoffMs, signal);
    }
  }
}

function requestDeezerJsonp(path, params = {}, timeout = 4000) {
  return new Promise((resolve, reject) => {
    const callbackName = `ld_dz_${Math.random().toString(36).slice(2)}`;
    const script = document.createElement("script");
    const query = new URLSearchParams({
      ...params,
      output: "jsonp",
      callback: callbackName,
    });

    const cleanup = () => {
      clearTimeout(timer);
      delete window[callbackName];
      if (script.parentNode) script.parentNode.removeChild(script);
    };

    const timer = setTimeout(() => {
      cleanup();
      reject(new Error("Deezer JSONP timeout"));
    }, timeout);

    window[callbackName] = (data) => {
      cleanup();
      if (data?.error) {
        reject(new Error(data.error.message || "Deezer error"));
        return;
      }
      resolve(data);
    };

    script.src = `${DEEZER_DIRECT_BASE}${path}?${query.toString()}`;
    script.onerror = () => {
      cleanup();
      reject(new Error("Deezer JSONP failed"));
    };

    document.body.appendChild(script);
  });
}

async function requestDeezer(path, params = {}) {
  const query = new URLSearchParams(params);
  const qs = query.toString();
  const proxyUrl = `${DEEZER_PROXY_BASE}${path}${qs ? `?${qs}` : ""}`;
  try {
    const data = await requestJson(proxyUrl, { timeout: 5000 });
    if (data?.error) throw new Error(data.error.message || "Deezer error");
    return data;
  } catch {
    return requestDeezerJsonp(path, params);
  }
}

export const listenbrainz = {
  getUserCount(username, { signal } = {}) {
    const user = encodeURIComponent(username.trim());
    return requestJson(`${LB_BASE}/user/${user}/listen-count`, {
      timeout: 15000,
      retries: 3,
      paceListenBrainz: true,
      signal,
    });
  },
  getUserListens(username, { maxTs, count = 1000, retries = 3, signal } = {}) {
    const user = encodeURIComponent(username.trim());
    const query = new URLSearchParams({ count: String(count) });
    if (Number.isFinite(maxTs)) {
      query.set("max_ts", String(Math.floor(maxTs)));
    }
    return requestJson(`${LB_BASE}/user/${user}/listens?${query.toString()}`, {
      timeout: 20000,
      retries,
      paceListenBrainz: true,
      signal,
    });
  },
  getUserStatsArtists(username, { range = "this_year", count = 10, offset = 0, signal } = {}) {
    const user = encodeURIComponent(username.trim());
    const query = new URLSearchParams({ range, count: String(count), offset: String(offset) });
    return requestJson(`${LB_BASE}/stats/user/${user}/artists?${query.toString()}`, {
      timeout: 15000,
      retries: 3,
      paceListenBrainz: true,
      signal,
    });
  },
  getUserStatsRecordings(username, { range = "this_year", count = 10, offset = 0, signal } = {}) {
    const user = encodeURIComponent(username.trim());
    const query = new URLSearchParams({ range, count: String(count), offset: String(offset) });
    return requestJson(`${LB_BASE}/stats/user/${user}/recordings?${query.toString()}`, {
      timeout: 15000,
      retries: 3,
      paceListenBrainz: true,
      signal,
    });
  },
  getUserStatsReleases(username, { range = "this_year", count = 10, offset = 0, signal } = {}) {
    const user = encodeURIComponent(username.trim());
    const query = new URLSearchParams({ range, count: String(count), offset: String(offset) });
    return requestJson(`${LB_BASE}/stats/user/${user}/releases?${query.toString()}`, {
      timeout: 15000,
      retries: 3,
      paceListenBrainz: true,
      signal,
    });
  },
  getUserListeningActivity(username, { range = "this_year", signal } = {}) {
    const user = encodeURIComponent(username.trim());
    const query = new URLSearchParams({ range });
    return requestJson(`${LB_BASE}/stats/user/${user}/listening-activity?${query.toString()}`, {
      timeout: 15000,
      retries: 3,
      paceListenBrainz: true,
      signal,
    });
  },
  getUserDailyActivity(username, { range = "this_year", signal } = {}) {
    const user = encodeURIComponent(username.trim());
    const query = new URLSearchParams({ range });
    return requestJson(`${LB_BASE}/stats/user/${user}/daily-activity?${query.toString()}`, {
      timeout: 15000,
      retries: 3,
      paceListenBrainz: true,
      signal,
    });
  },
  getRecordingMetadata(recordingMbids, inc = "tag", { signal } = {}) {
    const list = (recordingMbids || []).filter(Boolean).slice(0, 50);
    if (!list.length) return Promise.resolve({});
    const query = new URLSearchParams({
      recording_mbids: list.join(","),
      inc,
    });
    return requestJson(`${LB_BASE}/metadata/recording/?${query.toString()}`, {
      timeout: 15000,
      retries: 3,
      paceListenBrainz: true,
      signal,
    });
  },
};

export const lrclib = {
  get(trackName, artistName) {
    const query = new URLSearchParams({
      track_name: trackName.trim(),
      artist_name: artistName.trim(),
    });
    return requestJson(`${LRCLIB_BASE}/get?${query.toString()}`);
  },
  search(queryText) {
    const query = new URLSearchParams({ q: queryText.trim() });
    return requestJson(`${LRCLIB_BASE}/search?${query.toString()}`);
  },
};

export const deezer = {
  search(type, queryText, limit = 10) {
    const clean = queryText.replace(/["']/g, "").trim();
    return requestDeezer(`/search/${type}`, { q: clean, limit: String(limit) });
  },
  getTrack(id) {
    return requestDeezer(`/track/${encodeURIComponent(id)}`);
  },
  getAlbum(id) {
    return requestDeezer(`/album/${encodeURIComponent(id)}`);
  },
  getArtist(id) {
    return requestDeezer(`/artist/${encodeURIComponent(id)}`);
  },
};

export function stripParentheses(title) {
  const raw = String(title || "").trim();
  let stripped = raw;
  let prev;
  do {
    prev = stripped;
    stripped = stripped.replace(/\s*\([^()]*\)\s*/g, " ");
  } while (stripped !== prev);
  stripped = stripped.replace(/\s+/g, " ").trim();
  return stripped || raw;
}
