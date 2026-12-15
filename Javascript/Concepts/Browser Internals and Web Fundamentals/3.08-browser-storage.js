/**
 * ============================================================================
 * 3.8 Browser Storage — Complete Deep Explanation
 * ============================================================================
 *
 * Browsers offer multiple client-side storage mechanisms — each with radically
 * different capacities, lifetimes, Main-Thread blocking characteristics, network
 * behavior, and security risks (XSS vs CSRF).
 *
 * We will break this topic into 6 core concepts:
 *   1. Storage Comparison (`Cookies`, `localStorage`, `sessionStorage`, `IndexedDB`, `Cache API`)
 *   2. Why `localStorage` Is Dangerous for Auth Tokens & Bad for Large Data
 *   3. Cookie Security Attributes (`HttpOnly`, `Secure`, `SameSite`, `__Host-`)
 *   4. Cross-Tab Communication (`storage` Event, `BroadcastChannel`, Workers)
 *   5. Storage Quotas, Persistence & Eviction (`navigator.storage`)
 *   6. Modern Privacy: Storage Partitioning (Anti-Tracking)
 *
 * Followed by:
 *   7. Putting Everything Together (Cookie Security Evaluator + Resilient SafeStorage)
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 3.08-browser-storage.js
 */

"use strict";

// ============================================================================
// CONCEPT 1: Comparing All Major Browser Storage Mechanisms
// ============================================================================
//   +----------------+---------------+--------------+---------------+-----------------+
//   | Feature        | Cookies       | localStorage | sessionStorage| IndexedDB       |
//   +----------------+---------------+--------------+---------------+-----------------+
//   | Capacity       | ~4 KB/cookie  | ~5–10 MB     | ~5 MB         | Hundreds MB–GBs |
//   | Sent on HTTP?  | YES (auto!)   | NO           | NO            | NO              |
//   | Lifetime       | Session/Expire| Persistent   | Tab session   | Persistent      |
//   | Tab Scope      | Same origin   | Same origin  | Isolated/tab* | Same origin     |
//   | API Style      | Sync string   | Sync string  | Sync string   | Async object DB |
//   | Worker Access? | CookieStore   | NO           | NO            | YES (Workers/SW)|
//   +----------------+---------------+--------------+---------------+-----------------+
//   Plus: **Cache API** (`caches.open`) — async Request/Response storage used
//   primarily by Service Workers for offline PWAs & asset caching.
//
//   (*Legacy note: opening a tab with `target="_blank"` + opener can copy
//    initial `sessionStorage` once in some contexts, after which edits stay isolated.)

console.log("=== CONCEPT 1: Storage Mechanism Selector Guide ===");
{
  function recommendStorage({ needsServerAuth, sizeMB, needsWorkerAccess, tabScopedOnly }) {
    if (needsServerAuth) return "HttpOnly; Secure; SameSite Cookie";
    if (sizeMB > 5 || needsWorkerAccess) return "IndexedDB (or Cache API for HTTP responses)";
    if (tabScopedOnly) return "sessionStorage";
    return "localStorage (small non-sensitive preferences only)";
  }

  console.log("Session JWT    ->", recommendStorage({ needsServerAuth: true, sizeMB: 0.001 }));
  console.log("Offline 50MB   ->", recommendStorage({ needsServerAuth: false, sizeMB: 50, needsWorkerAccess: true }));
  console.log("Form wizard    ->", recommendStorage({ needsServerAuth: false, sizeMB: 0.1, tabScopedOnly: true }));
  console.log("Theme setting  ->", recommendStorage({ needsServerAuth: false, sizeMB: 0.001, tabScopedOnly: false }));
}

// ============================================================================
// CONCEPT 2: Why NOT Store JWTs or Huge JSON in `localStorage`?
// ============================================================================
// Two major architectural reasons:
//   1. **Security (XSS Exposure)**:
//      `localStorage` is readable by ANY JavaScript executing on your origin.
//      If a single npm package, analytics script, or XSS bug injects malicious
//      JS, `localStorage.getItem("token")` immediately exfiltrates every user's
//      auth token!
//      -> Store auth sessions in `HttpOnly; Secure; SameSite` cookies instead!
//   2. **Performance (Synchronous Main-Thread I/O + Serialization)**:
//      `localStorage.getItem/setItem` is synchronous and blocks the Main Thread.
//      It also stores ONLY UTF-16 strings — forcing `JSON.stringify` /
//      `JSON.parse` overhead on every read/write.
//   3. **Failure Modes**:
//      Writes throw `QuotaExceededError` when full (or in restricted private
//      modes), and `JSON.parse` throws if data is corrupted. Always wrap in `try/catch`!

console.log("\n=== CONCEPT 2: Measuring Sync Serialization Overhead ===");
{
  const largePrefs = Array.from({ length: 500 }, (_, i) => ({ id: i, enabled: i % 2 === 0 }));
  const serialized = JSON.stringify(largePrefs);
  const parsed = JSON.parse(serialized);
  console.log(`Serialized ${parsed.length} items -> ${serialized.length} UTF-16 chars`);
}

// ============================================================================
// CONCEPT 3: Cookie Security Attributes (`HttpOnly`, `Secure`, `SameSite`, `__Host-`)
// ============================================================================
//   - `HttpOnly`: Blocks `document.cookie` JS access -> protects against XSS theft.
//   - `Secure`: Cookie is transmitted ONLY over encrypted HTTPS connections.
//   - `SameSite`: Defends against CSRF (Cross-Site Request Forgery):
//       * `Strict`: Never sent on any cross-site request (not even clicking an
//         external link to your site!).
//       * `Lax` (modern browser default): Sent on top-level safe `GET`
//         navigations (clicking a link), blocked on cross-site `fetch`/POST/`<iframe>`.
//       * `None`: Sent on all cross-site requests (MUST also include `Secure`).
//   - `__Host-` prefix (e.g. `__Host-sid=...`): Browser enforces `Secure`,
//     `Path=/`, and NO `Domain` attribute — locking the cookie strictly to the
//     exact origin host (prevents compromised subdomains from overwriting it!).

// ============================================================================
// CONCEPT 4: Cross-Tab Synchronization (`storage` Event & `BroadcastChannel`)
// ============================================================================
// How do multiple open tabs of `https://app.example` stay in sync (e.g., logging
// out in Tab A logs out Tab B)?
//   1. `window.addEventListener("storage", (e) => ...)`:
//      Fires ONLY in **other** tabs of the same origin when `localStorage`
//      changes — it NEVER fires in the tab that performed `setItem`!
//   2. `new BroadcastChannel("app-sync")`:
//      Modern pub/sub channel across tabs, iframes, and Workers of the same
//      origin without touching disk storage.
//   3. `SharedWorker` or `ServiceWorker` `clients.matchAll()`.

console.log("\n=== CONCEPT 4: Guarded Cross-Tab Sync Listener ===");
{
  function createTabSyncChannel(channelName) {
    if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
      return {
        mode: "Node.js (browser tab sync guarded)",
        postMessage: (msg) => `Guarded post to '${channelName}': ${JSON.stringify(msg)}`,
        close: () => {},
      };
    }
    const bc = new BroadcastChannel(channelName);
    return {
      mode: "Browser BroadcastChannel",
      postMessage: (msg) => {
        bc.postMessage(msg);
        return `Posted to '${channelName}'`;
      },
      close: () => bc.close(),
    };
  }

  const sync = createTabSyncChannel("auth-sync");
  console.log("Channel:", sync.mode, "->", sync.postMessage({ type: "LOGOUT" }));
  sync.close();
}

// ============================================================================
// CONCEPT 5: Storage Quotas, Eviction & Persistence
// ============================================================================
//   - `navigator.storage.estimate()` (browser-only async API) returns `{ usage, quota }`
//     (Chromium typically grants an origin up to ~60–80% of free disk).
//   - Storage is **best-effort** by default: under OS disk pressure, the browser
//     can evict an entire origin's data (LRU across origins) unless
//     `await navigator.storage.persist()` returns `true` (persistent storage).

console.log("\n=== CONCEPT 5: Guarded Storage Quota Check ===");
{
  async function checkQuotaSafely() {
    if (typeof navigator === "undefined" || !navigator.storage?.estimate) {
      return { runtime: "Node.js (guarded)", usageMB: "N/A", quotaMB: "N/A" };
    }
    const { usage = 0, quota = 0 } = await navigator.storage.estimate();
    return {
      runtime: "Browser",
      usageMB: (usage / 1024 / 1024).toFixed(2),
      quotaMB: (quota / 1024 / 1024).toFixed(2),
    };
  }
  // Synchronous inspection note: avoid top-level await so Node CJS/ESM runs cleanly
  console.log("Quota helper ready (Browser guarded):", typeof checkQuotaSafely);
}

// ============================================================================
// CONCEPT 6: Modern Privacy — Storage Partitioning
// ============================================================================
// Historically, an embedded `<iframe src="https://tracker.test">` on `news.test`
// and `shop.test` shared the SAME `localStorage` and `IndexedDB` bucket — letting
// trackers follow users across unrelated sites!
//
// Modern Browsers (Chrome, Firefox, Safari) enforce **Storage Partitioning**:
//   Storage is keyed by `(top-level site, embedded origin)`!
//   So `tracker.test` inside `news.test` gets a completely separate storage
//   partition from `tracker.test` inside `shop.test`.

console.log("\n=== CONCEPT 6: Storage Partitioning Key Simulator ===");
{
  function getStoragePartitionKey(topLevelSite, frameOrigin, partitioningEnabled = true) {
    return partitioningEnabled ? `${topLevelSite}::${frameOrigin}` : frameOrigin;
  }

  console.log("Embed on news.test:", getStoragePartitionKey("https://news.test", "https://widget.test", true));
  console.log("Embed on shop.test:", getStoragePartitionKey("https://shop.test", "https://widget.test", true));
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Combines a Cookie `Set-Cookie` parser + XSS/CSRF visibility evaluator with a
// resilient `createSafeStorage` wrapper (TTL expiration, `try/catch` around
// `QuotaExceededError` / corrupt JSON, and Node-safe in-memory fallback).
//
//   +-------------------------+-----------------------------------------------+
//   | Storage Concept         | Role in Section 7 Simulator                   |
//   +-------------------------+-----------------------------------------------+
//   | Cookie Attributes       | Enforces `HttpOnly`, `Secure`, `SameSite`     |
//   | `__Host-` Validation    | Checks `Secure`, `Path=/`, and no `Domain`    |
//   | `localStorage` Safety   | Guards `typeof localStorage`, `try/catch`, TTL|
//   +-------------------------+-----------------------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  function parseSetCookie(headerStr) {
    const parts = headerStr.split(";").map((p) => p.trim());
    const [nameVal, ...attrParts] = parts;
    const eqIdx = nameVal.indexOf("=");
    const name = nameVal.slice(0, eqIdx);
    const value = nameVal.slice(eqIdx + 1);

    const attrs = {
      httpOnly: false,
      secure: false,
      sameSite: "Lax",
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

    const hostPrefixValid =
      !name.startsWith("__Host-") || (attrs.secure && attrs.path === "/" && attrs.domain === null);

    return { name, value, attrs, hostPrefixValid };
  }

  function evaluateCookieVisibility(cookie, context) {
    const { isHttps, isJsRead, isCrossSite, method, isTopLevelNav } = context;

    if (!cookie.hostPrefixValid) {
      return { accessible: false, reason: "Rejected: Invalid __Host- cookie attributes" };
    }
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
        return { accessible: false, reason: "Blocked: SameSite=Lax on non-navigational cross-site" };
      }
      if (ss === "none" && !cookie.attrs.secure) {
        return { accessible: false, reason: "Invalid: SameSite=None requires Secure" };
      }
    }
    return { accessible: true, reason: "Allowed" };
  }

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
          store.setItem(
            key,
            JSON.stringify({ value, expiresAt: ttlMs ? Date.now() + ttlMs : null })
          );
          return true;
        } catch {
          return false;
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

  const sessionCookie = parseSetCookie("__Host-sid=xyz123; HttpOnly; Secure; SameSite=Lax; Path=/");
  console.log("Parsed Cookie:", sessionCookie);

  const scenarios = [
    { label: "JS document.cookie read", isHttps: true, isJsRead: true, isCrossSite: false },
    { label: "Cross-site POST CSRF attack", isHttps: true, isJsRead: false, isCrossSite: true, method: "POST", isTopLevelNav: false },
    { label: "Cross-site link click (GET)", isHttps: true, isJsRead: false, isCrossSite: true, method: "GET", isTopLevelNav: true },
  ];
  console.table(scenarios.map((s) => ({ scenario: s.label, ...evaluateCookieVisibility(sessionCookie, s) })));

  const storage = createSafeStorage();
  storage.setJSON("theme", { mode: "dark", fontSize: 15 }, 60_000);
  console.log("SafeStorage read back:", storage.getJSON("theme"));
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Browser & HTTP Caching            (See 3.09-caching-and-browser-caching.js)
//   2. Service Workers & Offline Storage (See 3.10-service-workers-web-workers-shared-workers.js)
//   3. CORS, Preflight & Same-Origin     (See 3.12-cors-preflight-and-same-origin-policy.js)
//   4. HTTP Headers & Cookies            (See 3.13-http-https-methods-status-codes-headers.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: Why is `HttpOnly` effective against XSS cookie theft while `localStorage`
//     is vulnerable?
//     -> `HttpOnly` blocks JS (`document.cookie`) from reading the cookie, whereas
//        any script on the origin can read `localStorage`.
//
// Q2: What is the difference between `SameSite=Strict` and `SameSite=Lax` when
//     clicking an external link into your app?
//     -> `Lax` sends the cookie on top-level safe GET navigation; `Strict` omits
//        it even on external link clicks.
//
// Q3: Does `window.addEventListener("storage", ...)` fire inside the same tab
//     that called `localStorage.setItem()`?
//     -> No! It fires only in *other* open tabs of the same origin.
//
// Q4: Which browser storage APIs work inside Web Workers / Service Workers?
//     -> `IndexedDB` and `Cache API` (and `CookieStore` where supported);
//        `localStorage` and `sessionStorage` are synchronous Window-only APIs.
//
// Q5 (Coding Challenge): Write `isValidHostCookie(headerStr)` returning true
//     only if a `__Host-` cookie has `Secure`, `Path=/`, and NO `Domain` attribute.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  function isValidHostCookie(headerStr) {
    const parts = headerStr.split(";").map((p) => p.trim());
    const name = parts[0].split("=")[0];
    if (!name.startsWith("__Host-")) return false;
    const lowerAttrs = parts.slice(1).map((a) => a.toLowerCase());
    const hasSecure = lowerAttrs.includes("secure");
    const hasRootPath = lowerAttrs.includes("path=/");
    const hasDomain = lowerAttrs.some((a) => a.startsWith("domain="));
    return hasSecure && hasRootPath && !hasDomain;
  }

  console.log("Valid __Host-  :", isValidHostCookie("__Host-token=abc; Secure; HttpOnly; Path=/")); // true
  console.log("Invalid Domain :", isValidHostCookie("__Host-token=abc; Secure; Path=/; Domain=example.com")); // false
}
