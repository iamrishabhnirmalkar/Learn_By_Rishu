/**
 * ============================================================================
 * 3.12 CORS, Preflight & Same-Origin Policy — Complete Deep Explanation
 * ============================================================================
 *
 * Every web engineer has hit a red CORS error in the browser console and been
 * tempted to slap `Access-Control-Allow-Origin: *` everywhere. Understanding
 * *why* the Same-Origin Policy exists prevents critical security vulnerabilities
 * (like CSRF and cross-site data leaks) and fixes CORS bugs in seconds.
 *
 * We will break this topic into 6 core concepts:
 *   1. The Origin Tuple & Same-Origin Policy (SOP): What SOP Blocks vs Allows
 *   2. Why Browsers Enforce CORS (Ambient Cookies) While `curl`/Servers Ignore It
 *   3. Simple Requests vs Preflighted (`OPTIONS`) Requests
 *   4. Essential CORS Request & Response Headers (and `Access-Control-Max-Age`)
 *   5. Credentials Trap (`credentials: "include"` + `*`) & `Vary: Origin` Cache Poisoning
 *   6. Modern Cross-Origin Boundaries: `COOP`, `COEP`, `CORP` & `postMessage`
 *
 * Followed by:
 *   7. Putting Everything Together (Full Browser CORS Enforcement Simulator)
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 3.12-cors-preflight-and-same-origin-policy.js
 */

"use strict";

// ============================================================================
// CONCEPT 1: The Origin Tuple & Same-Origin Policy (SOP)
// ============================================================================
// An Origin is defined strictly by THREE components:
//   Origin = (scheme / protocol, host / domain, port)
//
// Note: Path (`/api/v1`) and query string (`?x=1`) are NOT part of the origin.
// Default ports are normalized (`https` -> `443`, `http` -> `80`).
//
// Comparing against `https://app.example.com/dashboard`:
//   - `https://app.example.com/settings`      -> SAME ORIGIN (only path differs)
//   - `https://app.example.com:443/api`       -> SAME ORIGIN (443 is default https)
//   - `http://app.example.com/api`            -> CROSS ORIGIN (scheme differs)
//   - `https://api.example.com/api`           -> CROSS ORIGIN (subdomain/host differs)
//   - `https://app.example.com:8443/api`      -> CROSS ORIGIN (port differs)
//
// What SOP Actually Blocks vs Allows:
//   - Cross-origin **READS** by JavaScript are BLOCKED by default:
//     * `fetch()` / `XMLHttpRequest` response bodies
//     * Reading `iframe.contentDocument` / `window.frames` DOM
//     * `canvas.toDataURL()` if painted with a cross-origin `<img>` ("tainted canvas")
//   - Cross-origin **EMBEDS** (`<img>`, `<script>`, `<link>`, `<video>`) and
//     simple HTML `<form>` **WRITES** are historically ALLOWED by default!
//     (Which is why CSRF tokens & `SameSite` cookies are required to protect writes.)

console.log("=== CONCEPT 1: Origin Tuple Comparison ===");
{
  function normalizeOrigin(urlStr) {
    const u = new URL(urlStr);
    const defaultPort = u.protocol === "https:" ? "443" : "80";
    return `${u.protocol}//${u.hostname}:${u.port || defaultPort}`;
  }

  function isSameOrigin(urlA, urlB) {
    return normalizeOrigin(urlA) === normalizeOrigin(urlB);
  }

  const base = "https://app.example.com/home";
  const targets = [
    "https://app.example.com/api",
    "https://app.example.com:443/api",
    "http://app.example.com/api",
    "https://api.example.com/api",
    "https://app.example.com:8443/api",
  ];
  console.table(
    targets.map((t) => ({ target: t, normalized: normalizeOrigin(t), sameOrigin: isSameOrigin(base, t) }))
  );
}

// ============================================================================
// CONCEPT 2: Why Browsers Enforce CORS (and `curl`/Postman Do Not)
// ============================================================================
// Think about what happens when you are logged into `bank.com` (your browser
// stores a session cookie for `bank.com`) and you visit `evil.com`:
//
//   [Tab: evil.com] -- fetch("https://bank.com/api/balance", { credentials: "include" }) --> [bank.com]
//          ^                                                                                    |
//          |--- Browser checks CORS headers before letting evil.com JS read the response <------+
//
// Why `bank.com` cannot stop `evil.com` from *sending* the request:
//   - The browser enforces CORS **on the response** (or before non-simple writes
//     via preflight).
//   - Server-to-server tools (`curl`, Node `fetch`, Postman) have NO ambient
//     user session cookies from another website, so they don't enforce CORS.
//
// Common Misconception:
//   "CORS secures my backend API against unauthorized callers."
//   FALSE! Anyone can call your API from `curl` or a script bypassing browsers.
//   CORS protects *your logged-in browser users* from malicious websites reading
//   their data; your server STILL needs real auth (JWT, session checks, RBAC).

console.log("\n=== CONCEPT 2: Browser vs Non-Browser Enforcement ===");
{
  console.log("In Node.js / curl: no browser SOP sandbox -> server-to-server requests ignore CORS headers.");
  console.log("In Browsers: SOP blocks JS from reading cross-origin responses unless CORS explicitly opts in.");
}

// ============================================================================
// CONCEPT 3: Simple Requests vs Preflighted (`OPTIONS`) Requests
// ============================================================================
// Browsers classify every cross-origin `fetch`/`XHR` into one of two paths:
//
// Path A — "Simple Request" (NO preflight sent):
//   ALL of these MUST be true:
//   1. Method is `GET`, `HEAD`, or `POST`.
//   2. Only CORS-safelisted request headers are manually set:
//      `Accept`, `Accept-Language`, `Content-Language`, `Content-Type`
//      (plus `Range` with simple byte values).
//   3. If `Content-Type` is set, its MIME type is ONLY one of:
//      - `application/x-www-form-urlencoded`
//      - `multipart/form-data`
//      - `text/plain`
//   4. No `ReadableStream` body and no `xhr.upload` event listeners.
//   Why? Because an HTML `<form>` could already issue those exact requests
//   before CORS existed!
//
// Path B — "Preflighted Request" (`OPTIONS` sent FIRST):
//   Triggered by ANY modern API pattern: `PUT`, `PATCH`, `DELETE`, custom
//   headers like `Authorization: Bearer ...` or `X-Api-Key`, or
//   `Content-Type: application/json`!
//
//   Preflight Wire Diagram:
//   Browser                                               API Server
//      |                                                      |
//      |--- OPTIONS /orders/42 ------------------------------>|
//      |    Origin: https://app.example.com                   |
//      |    Access-Control-Request-Method: DELETE             |
//      |    Access-Control-Request-Headers: authorization     |
//      |                                                      |
//      |<-- 204 No Content -----------------------------------|
//      |    Access-Control-Allow-Origin: https://app.example.com
//      |    Access-Control-Allow-Methods: GET, POST, DELETE   |
//      |    Access-Control-Allow-Headers: authorization       |
//      |    Access-Control-Max-Age: 86400                     |
//      |                                                      |
//      |--- DELETE /orders/42 (REAL REQUEST NOW SENT) ------->|
//      |    Origin: https://app.example.com                   |
//      |    Authorization: Bearer ...                         |
//      |<-- 200 OK (with Access-Control-Allow-Origin) --------|

console.log("\n=== CONCEPT 3: Simple vs Preflight Classification ===");
{
  const SIMPLE_METHODS = new Set(["GET", "HEAD", "POST"]);
  const SAFELISTED_HEADERS = new Set(["accept", "accept-language", "content-language", "content-type"]);
  const SIMPLE_CONTENT_TYPES = new Set(["application/x-www-form-urlencoded", "multipart/form-data", "text/plain"]);

  function requiresPreflight({ method = "GET", headers = {} }) {
    const upper = method.toUpperCase();
    if (!SIMPLE_METHODS.has(upper)) {
      return { preflight: true, reason: `Method ${upper} is non-simple` };
    }
    for (const [k, v] of Object.entries(headers)) {
      const lower = k.toLowerCase();
      if (!SAFELISTED_HEADERS.has(lower)) {
        return { preflight: true, reason: `Non-safelisted header: ${k}` };
      }
      if (lower === "content-type") {
        const mime = String(v).split(";")[0].trim().toLowerCase();
        if (!SIMPLE_CONTENT_TYPES.has(mime)) {
          return { preflight: true, reason: `Non-simple Content-Type: ${mime}` };
        }
      }
    }
    return { preflight: false, reason: "Meets all Simple Request rules" };
  }

  console.table([
    { case: "GET /public", ...requiresPreflight({ method: "GET" }) },
    { case: "POST form-urlencoded", ...requiresPreflight({ method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" } }) },
    { case: "POST application/json", ...requiresPreflight({ method: "POST", headers: { "Content-Type": "application/json" } }) },
    { case: "GET + Authorization", ...requiresPreflight({ method: "GET", headers: { Authorization: "Bearer xyz" } }) },
    { case: "DELETE /item/1", ...requiresPreflight({ method: "DELETE" }) },
  ]);
}

// ============================================================================
// CONCEPT 4: Key CORS Response Headers & Performance (`Max-Age`)
// ============================================================================
//   - `Access-Control-Allow-Origin`: Exact allowed origin (`https://app.com`) or `*`.
//   - `Access-Control-Allow-Methods`: Allowed methods in preflight (`GET, POST, PUT, DELETE`).
//   - `Access-Control-Allow-Headers`: Allowed non-safelisted headers (`Authorization, Content-Type`).
//   - `Access-Control-Allow-Credentials`: `true` if cookies/auth credentials are permitted.
//   - `Access-Control-Max-Age`: Seconds the browser caches the `OPTIONS` preflight
//     approval (e.g., `86400`), eliminating an extra RTT on every API call!
//     (Note: Chrome caps `Max-Age` at 7200s / 2 hours; Firefox at 86400s.)
//   - `Access-Control-Expose-Headers`: By default JS can ONLY read 7 safelisted
//     response headers (`Cache-Control`, `Content-Language`, `Content-Length`,
//     `Content-Type`, `Expires`, `Last-Modified`, `Pragma`). To read custom
//     headers like `X-Request-Id` or `ETag`, the server MUST list them here!

console.log("\n=== CONCEPT 4: CORS Exposed Headers Filter ===");
{
  const SAFELISTED_RESPONSE_HEADERS = new Set([
    "cache-control",
    "content-language",
    "content-length",
    "content-type",
    "expires",
    "last-modified",
    "pragma",
  ]);

  function getReadableResponseHeaders(rawHeaders, exposedList = []) {
    const exposed = new Set(exposedList.map((h) => h.toLowerCase()));
    const readable = {};
    for (const [k, v] of Object.entries(rawHeaders)) {
      const lower = k.toLowerCase();
      if (SAFELISTED_RESPONSE_HEADERS.has(lower) || exposed.has(lower)) {
        readable[k] = v;
      }
    }
    return readable;
  }

  const serverResHeaders = {
    "content-type": "application/json",
    "x-request-id": "req-9912",
    "x-internal-secret": "hidden",
  };
  console.log("Without Expose-Headers:", getReadableResponseHeaders(serverResHeaders));
  console.log("With Expose-Headers   :", getReadableResponseHeaders(serverResHeaders, ["X-Request-Id"]));
}

// ============================================================================
// CONCEPT 5: Credentials + Wildcard Trap & `Vary: Origin` Cache Poisoning
// ============================================================================
// Trap #1 — `Access-Control-Allow-Origin: *` with `credentials: "include"`:
//   The Fetch/CORS spec strictly FORBIDS wildcard `*` when credentials (cookies,
//   TLS client certs, HTTP Auth) are sent (`Access-Control-Allow-Credentials: true`).
//   Why? Because `*` + credentials would let ANY website steal authenticated
//   user data!
//   Fix: Check `req.headers.origin` against an explicit server-side allowlist,
//   and echo that single exact origin back in `Access-Control-Allow-Origin`.
//
// Trap #2 — Forgetting `Vary: Origin` behind a CDN/Cache:
//   Suppose `https://app.com` requests `GET /config`, and your server echoes:
//     `Access-Control-Allow-Origin: https://app.com`
//   If the CDN caches that response WITHOUT `Vary: Origin`, then when
//   `https://admin.com` requests `GET /config`, the CDN returns the cached
//   response containing `Access-Control-Allow-Origin: https://app.com` ->
//   `admin.com` fails CORS! Always set `Vary: Origin` whenever ACAO is dynamic.

console.log("\n=== CONCEPT 5: Credentialed CORS Validator ===");
{
  function validateCorsResponse({ requestOrigin, includeCredentials = false, serverHeaders = {} }) {
    const acao = serverHeaders["access-control-allow-origin"];
    const acac = serverHeaders["access-control-allow-credentials"] === "true";

    if (!acao) return { allowed: false, reason: "Missing Access-Control-Allow-Origin" };
    if (includeCredentials && acao === "*") {
      return { allowed: false, reason: "Spec forbids '*' when credentials are included" };
    }
    if (includeCredentials && !acac) {
      return { allowed: false, reason: "Missing Access-Control-Allow-Credentials: true" };
    }
    if (acao !== "*" && acao !== requestOrigin) {
      return { allowed: false, reason: `Origin mismatch (${requestOrigin} !== ${acao})` };
    }
    return { allowed: true, reason: "CORS check passed" };
  }

  console.log("Wildcard + credentials:", validateCorsResponse({
    requestOrigin: "https://app.example.com",
    includeCredentials: true,
    serverHeaders: { "access-control-allow-origin": "*", "access-control-allow-credentials": "true" },
  }));
  console.log("Exact origin + creds  :", validateCorsResponse({
    requestOrigin: "https://app.example.com",
    includeCredentials: true,
    serverHeaders: { "access-control-allow-origin": "https://app.example.com", "access-control-allow-credentials": "true" },
  }));
}

// ============================================================================
// CONCEPT 6: Modern Cross-Origin Boundaries (`COOP`, `COEP`, `CORP`, `postMessage`)
// ============================================================================
// Beyond `fetch` CORS, modern browsers isolate processes and resources via:
//   - `Cross-Origin-Resource-Policy` (`CORP: same-origin | same-site | cross-origin`):
//     Lets a server opt OUT of `<img>`/`<script>` cross-origin embedding (defends
//     against Spectre side-channel leaks).
//   - `Cross-Origin-Opener-Policy` (`COOP: same-origin`):
//     Severs `window.opener` references when opening popups on different origins.
//   - `Cross-Origin-Embedder-Policy` (`COEP: require-corp`):
//     Requires every subresource on the page to opt in via CORS or CORP.
//     Combined (`COOP: same-origin` + `COEP: require-corp`), the tab enters
//     Cross-Origin Isolation and unlocks `SharedArrayBuffer` & high-res timers!
//   - Safe Cross-Origin Window Messaging (`window.postMessage`):
//     Always specify exact `targetOrigin` (not `"*"`) when sending, and ALWAYS
//     verify `event.origin === expectedOrigin` on the receiving side.

console.log("\n=== CONCEPT 6: Safe postMessage Receiver Pattern ===");
{
  const TRUSTED_ORIGINS = new Set(["https://app.example.com", "https://checkout.example.com"]);

  function handleWindowMessage(event) {
    if (!TRUSTED_ORIGINS.has(event.origin)) {
      return { accepted: false, reason: `Rejected untrusted origin: ${event.origin}` };
    }
    return { accepted: true, payload: event.data };
  }

  console.log(handleWindowMessage({ origin: "https://evil.com", data: { cmd: "steal" } }));
  console.log(handleWindowMessage({ origin: "https://app.example.com", data: { cmd: "resize" } }));
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// End-to-end browser CORS pipeline simulation combining origin checks,
// preflight caching (`Access-Control-Max-Age`), and response enforcement.

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  class BrowserCorsPipeline {
    constructor(pageOrigin, allowlistedServerOrigins) {
      this.pageOrigin = pageOrigin;
      this.serverAllowlist = new Set(allowlistedServerOrigins);
      this.preflightCache = new Set();
    }

    sendFetch({ url, method = "GET", headers = {}, credentials = "same-origin" }) {
      const targetOrigin = new URL(url).origin;
      if (targetOrigin === this.pageOrigin) {
        return { outcome: "ALLOWED (Same-Origin)", preflightSent: false };
      }

      const needsPreflight =
        !["GET", "HEAD", "POST"].includes(method.toUpperCase()) ||
        Object.keys(headers).some((h) => h.toLowerCase() !== "content-type") ||
        (headers["Content-Type"] && headers["Content-Type"] !== "text/plain");

      const cacheKey = `${this.pageOrigin}->${targetOrigin}:${method}:${Object.keys(headers).join(",")}`;
      let preflightSent = false;

      if (needsPreflight && !this.preflightCache.has(cacheKey)) {
        preflightSent = true;
        if (!this.serverAllowlist.has(this.pageOrigin)) {
          return { outcome: "BLOCKED AT PREFLIGHT (Origin not allowlisted)", preflightSent };
        }
        this.preflightCache.add(cacheKey);
      }

      if (!this.serverAllowlist.has(this.pageOrigin)) {
        return { outcome: "BLOCKED BY CORS ON RESPONSE", preflightSent };
      }

      return {
        outcome: `ALLOWED (Cross-Origin, credentials=${credentials})`,
        preflightSent,
        cachedPreflightUsed: needsPreflight && !preflightSent,
      };
    }
  }

  const browser = new BrowserCorsPipeline("https://app.example.com", ["https://app.example.com"]);
  console.table([
    { req: "1. Same-origin GET", ...browser.sendFetch({ url: "https://app.example.com/me" }) },
    { req: "2. Cross-origin JSON POST (1st)", ...browser.sendFetch({ url: "https://api.example.com/pay", method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include" }) },
    { req: "3. Cross-origin JSON POST (2nd)", ...browser.sendFetch({ url: "https://api.example.com/pay", method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include" }) },
  ]);
}

// Concept Summary Table:
//   +------------------------------+------------------------------------------+
//   | Mechanism                    | Purpose                                  |
//   +------------------------------+------------------------------------------+
//   | Origin `(scheme, host, port)`| Security boundary for Same-Origin Policy |
//   | Simple Request               | Skips `OPTIONS` (GET/HEAD/POST + safelist)|
//   | Preflight (`OPTIONS`)        | Asks server permission before side effects|
//   | `Access-Control-Max-Age`     | Caches preflight approval to save 1 RTT  |
//   | `Vary: Origin`               | Stops CDN from caching wrong origin ACAO |
//   | `COOP` + `COEP`              | Enables Cross-Origin Isolation           |
//   +------------------------------+------------------------------------------+

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Cookies, SameSite & CSRF Protection  (See 3.08-browser-storage.js)
//   2. HTTP Headers & Security Hardening    (See 3.13-http-https-methods-status-codes-headers.js)
//   3. CDN Caching & `Vary` Keying          (See 3.09-caching-and-browser-caching.js)
//   4. SharedArrayBuffer & Isolation        (See 3.10-service-workers-web-workers-shared-workers.js)
//   5. Debugging CORS in Network Tab        (See 3.15-browser-devtools-skills.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Answers Before Checking!)
// ============================================================================
// Q1: Are `https://shop.site.com` and `https://api.shop.site.com` Same-Origin?
//     -> NO. The hostnames differ, so SOP treats them as cross-origin.
//
// Q2: Why did a `POST` with `Content-Type: application/json` trigger an `OPTIONS`
//     preflight request, whereas `text/plain` did not?
//     -> Only `application/x-www-form-urlencoded`, `multipart/form-data`, and
//        `text/plain` are CORS-safelisted `Content-Type` values.
//
// Q3: You call an API from `curl` and get 200 OK, yet Chrome throws a CORS
//     error. Is the server rejecting Chrome?
//     -> No — `curl` doesn't enforce CORS. Chrome itself blocks JS from reading
//        the response when `Access-Control-Allow-Origin` is missing/mismatched.
//
// Q4: Why can't you return `Access-Control-Allow-Origin: *` together with
//     `Access-Control-Allow-Credentials: true`?
//     -> The Fetch spec forbids wildcard origin when credentials are sent to
//        prevent arbitrary sites from reading authenticated responses.
//
// Q5: Which header lets frontend JS read a custom `X-RateLimit-Remaining`
//     header from a cross-origin response?
//     -> `Access-Control-Expose-Headers: X-RateLimit-Remaining`.
//
// Q6 (Coding): Write a small Express-like CORS middleware function that
//     safely echoes allowlisted origins, sets `Vary: Origin`, and handles
//     `OPTIONS` preflight with `Access-Control-Max-Age`.

console.log("\n=== SECTION 9: Quiz Verification (Safe CORS Middleware) ===");
{
  function createCorsHeaders(requestOrigin, method, allowlist) {
    if (!requestOrigin || !allowlist.includes(requestOrigin)) {
      return { status: 403, headers: {} };
    }
    const headers = {
      "Access-Control-Allow-Origin": requestOrigin,
      "Access-Control-Allow-Credentials": "true",
      Vary: "Origin",
    };
    if (method === "OPTIONS") {
      headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, DELETE";
      headers["Access-Control-Allow-Headers"] = "Authorization, Content-Type";
      headers["Access-Control-Max-Age"] = "7200";
      return { status: 204, headers };
    }
    return { status: 200, headers };
  }

  console.log("Allowed OPTIONS:", createCorsHeaders("https://app.site.com", "OPTIONS", ["https://app.site.com"]));
  console.log("Blocked Origin :", createCorsHeaders("https://evil.site.com", "GET", ["https://app.site.com"]));
}
