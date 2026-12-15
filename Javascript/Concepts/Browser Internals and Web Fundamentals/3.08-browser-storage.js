/**
 * @fileoverview 3.08 Browser Storage
 * @topic 3.8 Browser Storage
 * @summary Compares localStorage, sessionStorage, Cookies, IndexedDB, and Cache
 *          API; covers Cookie security flags, cross-tab synchronization,
 *          Storage Partitioning, and Quota management.
 */

"use strict";

/* ============================================================================
 * Q1. Compare localStorage, sessionStorage, Cookies, and IndexedDB.
 * ============================================================================
 * Answer:
 * | Feature        | Cookies              | localStorage       | sessionStorage     | IndexedDB           |
 * |----------------|----------------------|--------------------|--------------------|---------------------|
 * | Capacity       | ~4 KB per cookie     | ~5–10 MB           | ~5 MB              | Hundreds MBs–GBs    |
 * | Sent on HTTP?  | YES (every req)      | NO                 | NO                 | NO                  |
 * | Lifetime       | Session or Expires   | Persistent         | Tab/window session | Persistent          |
 * | Tab Scope      | Shared across origin | Shared across orig | Isolated per tab*  | Shared across orig  |
 * | API Style      | Sync (`doc.cookie`)  | Sync (strings)     | Sync (strings)     | Async (indexed objs)|
 * | Worker Access? | No (CookieStore opt) | NO                 | NO                 | YES (Workers & SW)  |
 *
 * (*Note: `window.open` / `target="_blank"` with opener can clone sessionStorage
 *  once in legacy cases, but changes afterwards remain isolated per tab.)
 */

/* ============================================================================
 * Q2. Why should you avoid storing JWTs or large JSON blobs in `localStorage`?
 * ============================================================================
 * Answer:
 * 1. Security (XSS): Any JavaScript running on your origin (including compromised
 *    third-party scripts or XSS payloads) can read `localStorage`. Auth session
 *    tokens belong in `HttpOnly; Secure; SameSite` cookies instead!
 * 2. Performance (Synchronous I/O): `localStorage.getItem/setItem` is blocking
 *    and synchronous on the Main Thread and only stores UTF-16 strings (requiring
 *    `JSON.parse`/`JSON.stringify` overhead on every access).
 */

/* ============================================================================
 * Q3. Explain key Cookie security attributes (`HttpOnly`, `Secure`, `SameSite`,
 *     `__Host-` prefix).
 * ============================================================================
 * Answer:
 * - `HttpOnly`: Blocks `document.cookie` JS access -> protects against XSS
 *   cookie theft.
 * - `Secure`: Transmits cookie ONLY over HTTPS.
 * - `SameSite`: Mitigates CSRF (Cross-Site Request Forgery):
 *     * `Strict`: Never sent on cross-site requests (even clicking external links).
 *     * `Lax` (modern browser default): Sent on top-level safe GET navigations
 *       (clicking a link), blocked on cross-site `fetch`/POST/iframes.
 *     * `None`: Sent on all cross-site requests (MUST also set `Secure`).
 * - `__Host-` cookie name prefix: Enforces `Secure`, `Path=/`, and NO `Domain`
 *   attribute (locks cookie strictly to exact host, preventing subdomain
 *   injection).
 */

/* ============================================================================
 * Q4. How do tabs in the same origin communicate storage or state changes?
 * ============================================================================
 * Answer:
 * 1. `window.addEventListener("storage", e)`: Fires in *other* open tabs of
 *    the same origin when `localStorage` changes (does NOT fire in the tab
 *    that made the write!).
 * 2. `BroadcastChannel("app-sync")`: Modern pub/sub messaging across tabs,
 *    iframes, and Workers of the same origin without touching disk storage.
 * 3. `SharedWorker` or `ServiceWorker` `clients.matchAll()` messaging.
 */

/* ============================================================================
 * Q5. What are Storage Quotas, Eviction, and Storage Partitioning?
 * ============================================================================
 * Answer:
 * - `navigator.storage.estimate()` reports `usage` and `quota` (often up to
 *   ~60–80% of free disk for an origin in Chromium).
 * - Under disk pressure, browsers evict non-persistent origin storage LRU-style
 *   unless `navigator.storage.persist()` is granted.
 * - Storage Partitioning (anti-tracking): Modern browsers partition
 *   `localStorage`, `IndexedDB`, and third-party cookies by `(top-level site,
 *   embedded origin)` so an embedded iframe cannot track a user across sites.
 */

// ============================================================================
// Runnable Simulation: Cookie Jar Security Evaluator & Safe Storage Wrapper
// ============================================================================

function parseSetCookie(headerStr) {
  const parts = headerStr.split(";").map((p) => p.trim());
  const [nameVal, ...attrParts] = parts;
  const eqIdx = nameVal.indexOf("=");
  const name = nameVal.slice(0, eqIdx);
  const value = nameVal.slice(eqIdx + 1);

  const attrs = {
    httpOnly: false,
    secure: false,
    sameSite: "Lax", // modern default when omitted
    path: "/",
    domain: null,
  };

  for (const attr of attrParts) {
    const [k, v] = attr.split("=");
    const key = k.toLowerCase();
    if (key === "httponly") attrs.httpOnly = true;
    else if (key === "secure") attrs.secure = true;
    else if (key === "samesite") attrs.sameSite = v || "Lax";
    else if (key === "path") attrs.path = v || "/";
    else if (key === "domain") attrs.domain = v;
  }

  return { name, value, attrs };
}

function evaluateCookieVisibility(cookie, context) {
  const { isHttps, isJsRead, isCrossSite, method, isTopLevelNav } = context;

  if (cookie.attrs.secure && !isHttps) {
    return { accessible: false, reason: "Blocked: Secure cookie over HTTP" };
  }
  if (isJsRead && cookie.attrs.httpOnly) {
    return { accessible: false, reason: "Blocked: HttpOnly prevents document.cookie" };
  }
  if (!isJsRead && isCrossSite) {
    const ss = cookie.attrs.sameSite.toLowerCase();
    if (ss === "strict") {
      return { accessible: false, reason: "Blocked: SameSite=Strict on cross-site" };
    }
    if (ss === "lax" && !(isTopLevelNav && method === "GET")) {
      return {
        accessible: false,
        reason: "Blocked: SameSite=Lax on non-navigational cross-site request",
      };
    }
    if (ss === "none" && !cookie.attrs.secure) {
      return { accessible: false, reason: "Invalid: SameSite=None requires Secure" };
    }
  }
  return { accessible: true, reason: "Allowed" };
}

/**
 * Safe storage wrapper that works in both Browser (localStorage) and Node.js
 * (in-memory fallback) and gracefully handles QuotaExceededError / JSON parse errors.
 */
function createSafeStorage(backend) {
  const memoryFallback = new Map();
  const store =
    backend ||
    (typeof localStorage !== "undefined"
      ? localStorage
      : {
          getItem: (k) => (memoryFallback.has(k) ? memoryFallback.get(k) : null),
          setItem: (k, v) => memoryFallback.set(k, String(v)),
          removeItem: (k) => memoryFallback.delete(k),
        });

  return {
    setJSON(key, value, ttlMs = null) {
      try {
        const envelope = {
          value,
          expiresAt: ttlMs ? Date.now() + ttlMs : null,
        };
        store.setItem(key, JSON.stringify(envelope));
        return true;
      } catch {
        return false; // e.g., QuotaExceededError or Safari Private Mode
      }
    },
    getJSON(key) {
      try {
        const raw = store.getItem(key);
        if (!raw) return null;
        const envelope = JSON.parse(raw);
        if (envelope.expiresAt && Date.now() > envelope.expiresAt) {
          store.removeItem(key);
          return null;
        }
        return envelope.value;
      } catch {
        return null;
      }
    },
  };
}

function runDemo() {
  console.log("=== 3.08 Browser Storage Demo ===");

  const sessionCookie = parseSetCookie(
    "__Host-sid=xyz123; HttpOnly; Secure; SameSite=Lax; Path=/"
  );
  console.log("Parsed Cookie:", sessionCookie);

  const scenarios = [
    { label: "JS document.cookie read", isHttps: true, isJsRead: true, isCrossSite: false },
    {
      label: "Cross-site POST CSRF attack",
      isHttps: true,
      isJsRead: false,
      isCrossSite: true,
      method: "POST",
      isTopLevelNav: false,
    },
    {
      label: "Cross-site top-level link click (GET)",
      isHttps: true,
      isJsRead: false,
      isCrossSite: true,
      method: "GET",
      isTopLevelNav: true,
    },
  ];

  console.log("\nCookie Security Checks:");
  console.table(
    scenarios.map((s) => ({
      scenario: s.label,
      ...evaluateCookieVisibility(sessionCookie, s),
    }))
  );

  const storage = createSafeStorage();
  storage.setJSON("theme", { mode: "dark", fontSize: 15 }, 60_000);
  console.log("\nSafeStorage read back:", storage.getJSON("theme"));
}

runDemo();
