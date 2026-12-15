/**
 * ============================================================================
 * 3.9 Caching & Browser Caching — Complete Deep Explanation
 * ============================================================================
 *
 * Let's understand HTTP and Browser Caching from the perspective of a systems
 * and frontend performance engineer — how browsers decide whether to read from
 * RAM, Service Worker, Disk, CDN, or Origin, and why small header mistakes
 * cause either stale broken apps or wasted network roundtrips.
 *
 * We will break this topic into 6 core concepts:
 *   1. The Browser Cache Lookup Hierarchy (Memory -> SW -> Disk -> Network)
 *   2. Strong (Freshness) Caching: `Cache-Control`, `max-age`, `s-maxage`, `Expires`
 *   3. Conditional Caching (Revalidation): `ETag`, `Last-Modified`, and `304`
 *   4. Critical Directives & Common Traps: `no-cache` vs `no-store`, `private` vs `public`
 *   5. Advanced Caching Patterns: `stale-while-revalidate`, `Vary`, and Cache Keying
 *   6. SPA & Production Cache-Busting Strategy (HTML vs Hashed Assets)
 *
 * Followed by:
 *   7. Putting Everything Together (Full Cache Lifecycle Simulation + Summary Table)
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 3.09-caching-and-browser-caching.js
 */

"use strict";

// ============================================================================
// CONCEPT 1: The Browser Cache Lookup Hierarchy
// ============================================================================
// When your page executes `fetch("/app.js")` or `<img src="/logo.png">`, the
// browser does NOT blindly open a TCP socket. It walks a layered cache pipeline
// from fastest/closest to slowest/farthest:
//
//   fetch("/app.js")
//        |
//        v
//   [1. Memory Cache] ---- HIT ---> 200 (from memory cache) [~0 ms, RAM]
//        | MISS
//        v
//   [2. Service Worker] -- HIT ---> SW CacheStorage / Custom Response
//        | MISS (or passthrough)
//        v
//   [3. HTTP Disk Cache] - FRESH -> 200 (from disk cache) [~1-5 ms, SSD]
//        | STALE
//        +--- Revalidate (If-None-Match / If-Modified-Since) ---> [CDN / Origin]
//        |                                                             |
//        |                                  304 Not Modified <---------+
//        |                                  (empty body, refresh TTL)
//        | MISS
//        v
//   [4. Network: CDN Edge -> Origin Server] -> 200 OK (with body + headers)
//
// Why each layer exists:
//   1. Memory Cache (In-Process RAM):
//      - Owned by the renderer process/tab; holds pre-decoded images, scripts,
//        and stylesheets used during the current navigation/session.
//      - Fastest possible read (~microseconds), cleared when the tab closes.
//      - Note: `preload` links and duplicate `<img>`/`<script>` tags on the same
//        page hit Memory Cache even if `Cache-Control` is short.
//   2. Service Worker (`CacheStorage` API):
//      - A programmable JavaScript network proxy (`sw.js`) controlled by YOUR
//        code. Runs before the HTTP Disk Cache and works completely offline.
//   3. HTTP Disk Cache:
//      - Persisted on disk across browser restarts, keyed by URL (and partitioned
//        by top-level site in modern browsers to prevent cross-site tracking!).
//      - Governed strictly by HTTP response headers (`Cache-Control`, `ETag`,
//        `Vary`, `Expires`).
//   4. Shared Caches (CDN / Reverse Proxy) -> Origin Server:
//      - Sits on the network between browser and your backend.
//
// Common Misconception:
//   "Browser caching only helps repeat visits days later."
//   Reality: Memory Cache prevents re-downloading shared CSS/fonts across SPA
//   route transitions and duplicate components within the *very same second*.

console.log("=== CONCEPT 1: Browser Cache Lookup Hierarchy ===");
{
  const lookupOrder = [
    { layer: "1. Memory Cache", storage: "Tab RAM", typicalLatency: "< 0.1 ms", survivesTabClose: false },
    { layer: "2. Service Worker", storage: "CacheStorage (Disk)", typicalLatency: "~1-3 ms", survivesTabClose: true },
    { layer: "3. HTTP Disk Cache", storage: "Browser Disk", typicalLatency: "~1-10 ms", survivesTabClose: true },
    { layer: "4. CDN Edge PoP", storage: "Edge RAM/NVMe", typicalLatency: "~10-30 ms", survivesTabClose: true },
    { layer: "5. Origin Server", storage: "App / DB", typicalLatency: "~50-300 ms", survivesTabClose: true },
  ];
  console.table(lookupOrder);
}

// ============================================================================
// CONCEPT 2: Strong (Freshness) Caching — Zero Network Roundtrips
// ============================================================================
// Strong caching means the browser decides *locally* that its cached copy is
// still fresh, so it does NOT send ANY HTTP request to the server.
//
// Primary Header: `Cache-Control` (HTTP/1.1+)
//   - `Cache-Control: max-age=3600`
//     The response is fresh for 3600 seconds (1 hour) from when it was generated.
//   - `Cache-Control: s-maxage=86400`
//     "Shared max-age" — overrides `max-age` ONLY for shared caches (CDNs,
//     proxies), NOT for the user's browser!
//     Example: `Cache-Control: public, max-age=60, s-maxage=3600`
//       -> Browser caches for 60s; CDN caches for 1 hour.
//   - Legacy `Expires: Wed, 21 Oct 2026 07:28:00 GMT`
//     Uses an absolute timestamp (vulnerable to client clock skew). Ignored
//     whenever `Cache-Control: max-age` or `s-maxage` is present.
//
// How the browser computes Freshness (`age < max-age`):
//   1. `response_time - request_time` + `Age` header (seconds spent in CDN)
//      gives `initial_age`.
//   2. `current_age = initial_age + (now - response_time)`.
//   3. If `current_age < max-age` -> FRESH HIT (`200 (from disk/memory cache)`).
//
// Why `immutable` matters:
//   When a user hits Cmd+R / F5 (normal reload), browsers traditionally send
//   conditional revalidation requests even for fresh assets. Adding
//   `Cache-Control: public, max-age=31536000, immutable` tells the browser:
//   "This URL will NEVER change — skip revalidation even on reload!"

console.log("\n=== CONCEPT 2: Strong Caching Freshness Math ===");
{
  function evaluateFreshness({ maxAgeSec, sMaxAgeSec, ageHeaderSec = 0, elapsedSinceFetchSec, isSharedCdn = false }) {
    const ttl = isSharedCdn && sMaxAgeSec !== undefined ? sMaxAgeSec : maxAgeSec;
    const currentAge = ageHeaderSec + elapsedSinceFetchSec;
    const isFresh = currentAge < ttl;
    return {
      cacheType: isSharedCdn ? "Shared CDN" : "Browser",
      effectiveMaxAgeSec: ttl,
      currentAgeSec: currentAge,
      decision: isFresh ? "FRESH_HIT (0 network RTT)" : "STALE (must revalidate)",
    };
  }

  console.table([
    evaluateFreshness({ maxAgeSec: 60, sMaxAgeSec: 3600, ageHeaderSec: 15, elapsedSinceFetchSec: 30, isSharedCdn: false }),
    evaluateFreshness({ maxAgeSec: 60, sMaxAgeSec: 3600, ageHeaderSec: 15, elapsedSinceFetchSec: 50, isSharedCdn: false }),
    evaluateFreshness({ maxAgeSec: 60, sMaxAgeSec: 3600, ageHeaderSec: 15, elapsedSinceFetchSec: 50, isSharedCdn: true }),
  ]);
}

// ============================================================================
// CONCEPT 3: Conditional Caching (Revalidation) & `304 Not Modified`
// ============================================================================
// Once a cached response becomes stale (`current_age >= max-age`), the browser
// does NOT delete it! Instead, it keeps the stale entry and asks the server:
// "Is my cached copy still valid?" — this is Conditional Revalidation.
//
// Two Validator Mechanisms:
//   1. Strong Validator — `ETag` / `If-None-Match` (Preferred):
//      Server returns a content hash or version tag:
//        `ETag: "9f8a2c-v3"` (or weak `W/"9f8a2c-v3"` for byte-similar equivalents)
//      On expiry, browser sends:
//        `If-None-Match: "9f8a2c-v3"`
//
//   2. Timestamp Validator — `Last-Modified` / `If-Modified-Since`:
//      Server returns:
//        `Last-Modified: Tue, 15 Dec 2026 10:00:00 GMT`
//      On expiry, browser sends:
//        `If-Modified-Since: Tue, 15 Dec 2026 10:00:00 GMT`
//      Limitations: 1-second resolution (misses sub-second edits), fails when
//      a build touches file mtime without changing contents.
//
// Wire Flow on Revalidation:
//   Browser                                              Origin / CDN
//      |                                                      |
//      |--- GET /index.html --------------------------------->|
//      |    If-None-Match: "html-v1"                          |
//      |                                                      | (hash matches!)
//      |<-- HTTP/1.1 304 Not Modified ------------------------|
//      |    Cache-Control: no-cache                           |
//      |    ETag: "html-v1"                                   |
//      |    (0-byte body! Browser reuses disk copy & resets   |
//      |     freshness timestamp)                             |
//
// Why `304` still costs 1 RTT:
//   You save downloading a 500 KB payload, so bandwidth drops to ~0, BUT you
//   still pay 1 network Round-Trip Time (RTT) for the validation check.

console.log("\n=== CONCEPT 3: ETag Conditional Revalidation Flow ===");
{
  function handleConditionalGet(serverState, reqHeaders) {
    if (reqHeaders["if-none-match"] && reqHeaders["if-none-match"] === serverState.etag) {
      return { status: 304, bodyBytes: 0, headers: { etag: serverState.etag }, note: "Body reused from browser disk" };
    }
    if (
      !reqHeaders["if-none-match"] &&
      reqHeaders["if-modified-since"] &&
      reqHeaders["if-modified-since"] === serverState.lastModified
    ) {
      return { status: 304, bodyBytes: 0, headers: { "last-modified": serverState.lastModified }, note: "Timestamp unchanged" };
    }
    return {
      status: 200,
      bodyBytes: serverState.body.length,
      headers: { etag: serverState.etag, "last-modified": serverState.lastModified },
      body: serverState.body,
      note: "Full payload sent",
    };
  }

  const serverFile = {
    etag: '"bundle-hash-88ab"',
    lastModified: "Tue, 15 Dec 2026 10:00:00 GMT",
    body: "console.log('large app payload...');",
  };

  console.log("Matching ETag ->", handleConditionalGet(serverFile, { "if-none-match": '"bundle-hash-88ab"' }));
  console.log("Stale ETag    ->", handleConditionalGet(serverFile, { "if-none-match": '"bundle-hash-old"' }));
}

// ============================================================================
// CONCEPT 4: Critical Directives & Common Traps (`no-cache` vs `no-store`)
// ============================================================================
// This is the #1 source of caching bugs and interview traps:
//
//   +-------------------+--------------------+--------------------------------+
//   | Directive         | Stored on Disk?    | Behavior Before Reuse          |
//   +-------------------+--------------------+--------------------------------+
//   | no-cache          | YES!               | MUST revalidate with server    |
//   |                   |                    | (`If-None-Match` -> 304/200)   |
//   | no-store          | NO (never cached)  | Always fetch fresh full body   |
//   | max-age=0         | YES!               | Stale immediately -> revalidate|
//   | must-revalidate   | YES!               | Once stale, NEVER serve stale  |
//   |                   |                    | even if network is offline     |
//   | private           | Browser only       | CDNs/proxies MUST NOT store    |
//   | public            | Browser + CDN      | Shared proxies may cache too   |
//   +-------------------+--------------------+--------------------------------+
//
// Common Misconception #1:
//   "Setting `Cache-Control: no-cache` stops the browser from storing data."
//   FALSE! `no-cache` means "do not serve *without revalidating*". Sensitive
//   banking, auth, or PII responses MUST use `Cache-Control: no-store`.
//
// Common Misconception #2:
//   "Omitting `Cache-Control` disables caching."
//   FALSE! Without `Cache-Control` or `Expires`, browsers apply *heuristic
//   caching* (typically ~10% of `now - Last-Modified`), causing mysterious stale
//   responses. Always send explicit `Cache-Control` headers!

console.log("\n=== CONCEPT 4: Directive Matrix Comparison ===");
{
  const directiveGuide = [
    { useCase: "User banking balance / PII", header: "no-store", diskSaved: false, networkSaved: false },
    { useCase: "SPA index.html entrypoint", header: "no-cache", diskSaved: true, networkSaved: "Bandwidth only (304)" },
    { useCase: "Logged-in user's profile JSON", header: "private, max-age=60", diskSaved: true, networkSaved: "Yes (Browser only)" },
    { useCase: "Public blog post / product list", header: "public, max-age=60, s-maxage=600", diskSaved: true, networkSaved: "Yes (Browser + CDN)" },
    { useCase: "Content-hashed JS/CSS bundle", header: "public, max-age=31536000, immutable", diskSaved: true, networkSaved: "Yes (1 year, 0 RTT)" },
  ];
  console.table(directiveGuide);
}

// ============================================================================
// CONCEPT 5: `stale-while-revalidate` and the `Vary` Header
// ============================================================================
// 5.1 `stale-while-revalidate` (SWR):
//   `Cache-Control: max-age=60, stale-while-revalidate=300`
//
//   Timeline:
//     0s -------- 60s -------------------------- 360s ---------->
//     |  FRESH HIT |   SWR WINDOW (serve stale    | EXPIRED
//     |  (0 ms)    |   immediately at 0 ms AND    | (block &
//     |            |   refresh asynchronously!)   |  revalidate)
//
//   Why engineers love SWR:
//     Users get instant cached responses even after `max-age` expires, while
//     the browser silently updates the cache in the background for the next
//     request. Great for feeds, avatars, non-critical configs.
//     (Note: `stale-if-error=86400` similarly serves stale if origin returns 5xx.)
//
// 5.2 The `Vary` Header (Preventing Cache Poisoning!):
//   By default, caches key responses by URL (+ method). What if `/api/data`
//   returns Brotli to Chrome, gzip to an older client, or different CORS
//   headers per `Origin`?
//     `Vary: Accept-Encoding, Origin`
//   instructs caches to include those request headers in the cache key:
//     CacheKey = (URL, Accept-Encoding, Origin)
//   Warning: Never put `Vary: User-Agent` on a CDN — thousands of User-Agent
//   strings destroy your cache hit ratio!

console.log("\n=== CONCEPT 5: Vary Header Cache Keying Simulation ===");
{
  class VaryAwareCache {
    constructor() {
      this.store = new Map();
    }
    _buildKey(url, reqHeaders, varyList) {
      const normalized = {};
      for (const h of varyList) {
        normalized[h.toLowerCase()] = reqHeaders[h.toLowerCase()] || "";
      }
      return `${url}::${JSON.stringify(normalized)}`;
    }
    set(url, reqHeaders, varyHeaders, value) {
      const key = this._buildKey(url, reqHeaders, varyHeaders);
      this.store.set(key, value);
      return key;
    }
    get(url, reqHeaders, varyHeaders) {
      const key = this._buildKey(url, reqHeaders, varyHeaders);
      return this.store.get(key) ?? null;
    }
  }

  const cdn = new VaryAwareCache();
  const vary = ["Accept-Encoding", "Origin"];
  cdn.set("/api/config", { "accept-encoding": "br", origin: "https://app.com" }, vary, { encoding: "br", acao: "https://app.com" });
  cdn.set("/api/config", { "accept-encoding": "gzip", origin: "https://admin.com" }, vary, { encoding: "gzip", acao: "https://admin.com" });

  console.log("Client A (br, app.com)  :", cdn.get("/api/config", { "accept-encoding": "br", origin: "https://app.com" }, vary));
  console.log("Client B (gzip, app.com):", cdn.get("/api/config", { "accept-encoding": "gzip", origin: "https://app.com" }, vary));
}

// ============================================================================
// CONCEPT 6: Production SPA Cache-Busting Strategy
// ============================================================================
// Suppose you deploy a React/Vite app. If `index.html` were cached for 1 year,
// users would keep loading old JS bundles even after you ship a bug fix!
// Conversely, if `main.js` were `no-cache`, every page load would stall on
// revalidation.
//
// Gold-Standard Two-Tier Deployment Strategy:
//   1. Entrypoint HTML (`index.html`, never content-hashed):
//        `Cache-Control: no-cache` + `ETag`
//      -> Browser always checks for the latest HTML (fast `304` if unchanged).
//   2. Content-Hashed Assets (`main.9f8a2c.js`, `vendor.4d12e0.css`, `logo.7a1b.svg`):
//        `Cache-Control: public, max-age=31536000, immutable`
//      -> Cached for 1 year with ZERO revalidation requests.
//      -> When code changes, Vite/Webpack outputs a NEW filename (`main.c4e91b.js`),
//         and the fresh `index.html` points to the new URL ("cache busting").
//
// Deployment Order Gotcha (Blue/Green or Rolling Deploys):
//   Upload new hashed JS/CSS chunks FIRST, and swap `index.html` LAST (and keep
//   old chunks around briefly) so users with an older `index.html` don't get
//   404s for lazy-loaded code-split chunks mid-deploy!

console.log("\n=== CONCEPT 6: SPA Cache-Busting Simulation ===");
{
  const v1Manifest = { html: "/index.html", entryJs: "/assets/app.111aaa.js", lazyChunk: "/assets/chart.222bbb.js" };
  const v2Manifest = { html: "/index.html", entryJs: "/assets/app.999zzz.js", lazyChunk: "/assets/chart.222bbb.js" };

  console.log("v1 entrypoint ->", v1Manifest.entryJs, "(immutable 1 yr)");
  console.log("v2 deploy: index.html revalidates (200) -> points to", v2Manifest.entryJs);
  console.log("Unchanged lazy chunk keeps same hash ->", v2Manifest.lazyChunk, "(still 100% cached!)");
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Full HTTP Cache + Origin Server simulator covering:
//   - Strong Caching (`max-age`, `immutable`)
//   - Conditional Revalidation (`ETag` / `If-None-Match` -> `304 Not Modified`)
//   - `no-cache` vs `no-store`
//   - `stale-while-revalidate` background refresh
//   - `Vary` cache keying

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  class OriginServer {
    constructor() {
      this.resources = new Map();
      this.originHits = [];
    }
    setResource(url, body, cacheControl, etag, vary = []) {
      this.resources.set(url, { body, cacheControl, etag, vary });
    }
    handleRequest(url, headers = {}) {
      const res = this.resources.get(url);
      if (!res) return { status: 404, headers: {}, body: null };

      if (headers["if-none-match"] && headers["if-none-match"] === res.etag) {
        this.originHits.push(`ORIGIN ${url} -> 304 Not Modified`);
        return {
          status: 304,
          headers: { "cache-control": res.cacheControl, etag: res.etag, vary: res.vary.join(", ") },
          body: null,
        };
      }

      this.originHits.push(`ORIGIN ${url} -> 200 OK`);
      return {
        status: 200,
        headers: { "cache-control": res.cacheControl, etag: res.etag, vary: res.vary.join(", ") },
        body: res.body,
      };
    }
  }

  class BrowserHttpCache {
    constructor(origin) {
      this.origin = origin;
      this.diskCache = new Map();
    }
    _parseCacheControl(header = "") {
      const directives = {};
      header.split(",").forEach((part) => {
        const [k, v] = part.trim().toLowerCase().split("=");
        if (k) directives[k] = v !== undefined ? Number(v) : true;
      });
      return directives;
    }
    fetch(url, nowSec) {
      const cached = this.diskCache.get(url);
      if (cached) {
        const age = nowSec - cached.storedAtSec;
        const maxAge = cached.directives["max-age"] ?? 0;
        const swr = cached.directives["stale-while-revalidate"] ?? 0;

        if (!cached.directives["no-cache"] && age < maxAge) {
          return { source: "DISK_CACHE (Fresh Hit)", status: 200, body: cached.body };
        }
        if (!cached.directives["no-cache"] && age < maxAge + swr) {
          this._revalidate(url, cached, nowSec);
          return { source: "DISK_CACHE (SWR Immediate + Async Revalidate)", status: 200, body: cached.body };
        }
        return this._revalidate(url, cached, nowSec);
      }
      const resp = this.origin.handleRequest(url);
      this._storeIfAllowed(url, resp, nowSec);
      return { source: "NETWORK (Cold Miss)", status: resp.status, body: resp.body };
    }
    _revalidate(url, cached, nowSec) {
      const resp = this.origin.handleRequest(url, { "if-none-match": cached.etag });
      if (resp.status === 304) {
        cached.storedAtSec = nowSec;
        cached.directives = this._parseCacheControl(resp.headers["cache-control"]);
        return { source: "REVALIDATED (304 -> Disk Body)", status: 304, body: cached.body };
      }
      this._storeIfAllowed(url, resp, nowSec);
      return { source: "REVALIDATED (200 New Body)", status: resp.status, body: resp.body };
    }
    _storeIfAllowed(url, resp, nowSec) {
      const directives = this._parseCacheControl(resp.headers["cache-control"]);
      if (directives["no-store"]) return;
      this.diskCache.set(url, {
        body: resp.body,
        etag: resp.headers.etag,
        directives,
        storedAtSec: nowSec,
      });
    }
  }

  // Guarded browser CacheStorage check so Node.js runs cleanly with zero errors
  const hasBrowserCacheStorage = typeof caches !== "undefined";
  console.log("Browser CacheStorage API available?", hasBrowserCacheStorage);

  const origin = new OriginServer();
  origin.setResource("/index.html", "<html>v1</html>", "no-cache", '"html-v1"');
  origin.setResource("/app.a1b2c3.js", "console.log('v1')", "public, max-age=31536000, immutable", '"js-v1"');
  origin.setResource("/feed.json", '{"posts":[1,2]}', "max-age=10, stale-while-revalidate=20", '"feed-v1"');
  origin.setResource("/bank.json", '{"balance":500}', "no-store", '"sec-1"');

  const cache = new BrowserHttpCache(origin);
  const trace = [
    ["t=0s  /index.html", cache.fetch("/index.html", 0)],
    ["t=2s  /index.html (no-cache -> 304)", cache.fetch("/index.html", 2)],
    ["t=0s  /app.a1b2c3.js", cache.fetch("/app.a1b2c3.js", 0)],
    ["t=99s /app.a1b2c3.js (strong hit)", cache.fetch("/app.a1b2c3.js", 99)],
    ["t=0s  /feed.json", cache.fetch("/feed.json", 0)],
    ["t=15s /feed.json (SWR window)", cache.fetch("/feed.json", 15)],
    ["t=0s  /bank.json", cache.fetch("/bank.json", 0)],
    ["t=1s  /bank.json (no-store)", cache.fetch("/bank.json", 1)],
  ];

  console.table(trace.map(([step, res]) => ({ step, source: res.source, status: res.status })));
}

// Concept Summary Table:
//   +-------------------------+--------------------------------------------------+
//   | Mechanism               | Role                                             |
//   +-------------------------+--------------------------------------------------+
//   | Memory / Disk Cache     | Stores responses locally to avoid network hits   |
//   | max-age / immutable     | Strong freshness without contacting the server   |
//   | ETag / If-None-Match    | Conditional validation returning 304 (0-byte)    |
//   | no-cache vs no-store    | Revalidate-before-use vs never-store-anywhere    |
//   | stale-while-revalidate  | Serve stale instantly + refresh asynchronously   |
//   | Vary                    | Adds request headers (e.g. Origin) to cache key  |
//   +-------------------------+--------------------------------------------------+

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Service Workers & CacheStorage API  (See 3.10-service-workers-web-workers-shared-workers.js)
//   2. Browser Storage & Partitioning      (See 3.08-browser-storage.js)
//   3. HTTP Methods, Status Codes & Vary   (See 3.13-http-https-methods-status-codes-headers.js)
//   4. CDNs, Edge PoPs & Latency           (See 3.14-dns-tcp-tls-handshake-cdn.js)
//   5. Network Waterfall in DevTools       (See 3.15-browser-devtools-skills.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Answers Before Checking!)
// ============================================================================
// Q1: What is the browser's cache lookup order before hitting origin?
//     -> Memory Cache -> Service Worker (CacheStorage) -> HTTP Disk Cache -> CDN -> Origin.
//
// Q2: Does `Cache-Control: no-cache` prevent the browser from writing to disk?
//     -> NO. It stores the response on disk, but MUST revalidate (`304`/`200`)
//        before serving it. Use `no-store` to forbid storage completely.
//
// Q3: You set `Cache-Control: public, max-age=60, s-maxage=3600`. How long does
//     a user's browser cache it vs a CDN?
//     -> Browser caches for 60s (`max-age`); CDN caches for 3600s (`s-maxage`).
//
// Q4: Why can returning `ETag` + `304` still hurt LCP if used on every JS file?
//     -> Because conditional validation still costs 1 full network RTT per asset
//        (unlike `max-age=31536000, immutable` on hashed assets = 0 RTT).
//
// Q5: Your API echoes `Access-Control-Allow-Origin` dynamically and sits behind
//     a CDN, but omits `Vary: Origin`. What breaks?
//     -> Cache poisoning: Origin A's CORS header gets cached and served to
//        Origin B, causing browser CORS failures for Origin B!
//
// Q6 (Coding): Write a small helper `chooseSpaCachingHeader(filePath)` that
//     returns the right `Cache-Control` header for HTML vs content-hashed assets.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  function chooseSpaCachingHeader(filePath) {
    if (filePath.endsWith(".html")) {
      return "no-cache";
    }
    // Matches content hash like app.9f8a2c1d.js or styles.a1b2c3d4.css
    const hasContentHash = /\.[a-f0-9]{6,}\.(js|css|woff2|png|svg)$/i.test(filePath);
    if (hasContentHash) {
      return "public, max-age=31536000, immutable";
    }
    return "public, max-age=3600, must-revalidate";
  }

  console.log("/index.html           ->", chooseSpaCachingHeader("/index.html"));
  console.log("/assets/app.9f8a2c.js ->", chooseSpaCachingHeader("/assets/app.9f8a2c.js"));
  console.log("/favicon.ico          ->", chooseSpaCachingHeader("/favicon.ico"));
}
