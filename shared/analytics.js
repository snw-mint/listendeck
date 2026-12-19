const VERCEL_ANALYTICS_SCRIPT_URL = "/_vercel/insights/script.js";
const PRODUCTION_VERCEL_HOST = "listendeck.vercel.app";

const BLOCKED_PROP_KEYS = new Set([
  "user",
  "user1",
  "user2",
  "u1",
  "u2",
  "username",
  "track",
  "artist",
  "album",
  "title",
  "query",
  "not_found",
  "id",
]);

export const EVENTS = Object.freeze({
  SEARCH_SUBMIT: "search_submit",
  PERIOD_CHANGE: "period_change",
  STYLE_CHANGE: "style_change",
  LYRICS_TRANSLATE: "lyrics_translate",
  EXPORT_CARD: "export_card",
  THEME_TOGGLE: "theme_toggle",
  SHORTCUT_USED: "shortcut_used",
  NAV_CLICK: "nav_click",
});

let analyticsInitialized = false;

function isProductionHost() {
  if (window.location.protocol !== "https:") return false;
  const host = window.location.hostname.toLowerCase();
  if (!host || host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "0.0.0.0") {
    return false;
  }
  if (host.endsWith(".vercel.app") && host !== PRODUCTION_VERCEL_HOST) {
    return false;
  }
  return true;
}

function sanitizeUrl(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl) {
    return `${window.location.origin}${window.location.pathname}`;
  }
  try {
    const parsed = new URL(rawUrl, window.location.origin);
    return `${parsed.origin}${parsed.pathname}`;
  } catch {
    return rawUrl.split("?")[0].split("#")[0] || "/";
  }
}

function sanitizeEventProps(props) {
  if (!props || typeof props !== "object") return undefined;
  const clean = {};
  for (const [key, value] of Object.entries(props)) {
    if (BLOCKED_PROP_KEYS.has(key.toLowerCase())) continue;
    if (value === undefined) continue;
    clean[key] = value;
  }
  return Object.keys(clean).length > 0 ? clean : undefined;
}

function sanitizeBeforeSend(event) {
  if (!event || typeof event !== "object") return event;
  return {
    ...event,
    url: sanitizeUrl(event.url),
  };
}

export function trackEvent(event, props) {
  if (!event || typeof window.va !== "function") return;
  const cleanProps = sanitizeEventProps(props);
  if (cleanProps) {
    window.va("event", { name: event, data: cleanProps });
    return;
  }
  window.va("event", { name: event });
}

function handleDeclarativeClick(event) {
  if (!(event.target instanceof Element)) return;
  const target = event.target.closest("[data-track]");
  if (!target) return;
  const eventName = target.getAttribute("data-track");
  if (!eventName) return;

  const rawProps = target.getAttribute("data-track-props");
  let parsedProps;
  if (rawProps) {
    try {
      parsedProps = JSON.parse(rawProps);
    } catch {
      parsedProps = undefined;
    }
  }
  trackEvent(eventName, parsedProps);
}

export function initAnalytics() {
  if (analyticsInitialized) return;
  analyticsInitialized = true;

  document.addEventListener("click", handleDeclarativeClick);

  if (!isProductionHost()) return;
  if (document.querySelector(`script[src="${VERCEL_ANALYTICS_SCRIPT_URL}"]`)) return;

  window.va =
    window.va ||
    function () {
      (window.vaq = window.vaq || []).push(arguments);
    };
  window.va("beforeSend", sanitizeBeforeSend);

  const script = document.createElement("script");
  script.defer = true;
  script.src = VERCEL_ANALYTICS_SCRIPT_URL;
  document.head.appendChild(script);
}
