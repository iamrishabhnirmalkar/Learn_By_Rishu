/**
 * ============================================================================
 * 3.13 HTTP, HTTPS, Methods, Status Codes & Headers — Complete Deep Explanation
 * ============================================================================
 *
 * HTTP is the application-layer protocol powering every `fetch()`, navigation,
 * image load, and API call on the web. Understanding how HTTP evolved across
 * 1.1 -> 2 -> 3, how method idempotency governs safe retries, why `307`/`308`
 * differ from `301`/`302`, and how HTTPS + security headers defend your app
 * separates surface-level usage from production engineering.
 *
 * We will break this topic into 6 core concepts:
 *   1. Evolution of HTTP: HTTP/1.1 vs HTTP/2 vs HTTP/3 (QUIC) & Head-of-Line Blocking
 *   2. HTTP Message Anatomy (Request Line, Headers, Body) & Persistent Connections
 *   3. HTTP Methods: Safety, Idempotency & `Idempotency-Key` Retries
 *   4. Status Code Families & Tricky Pairs (`301/302` vs `307/308`, `401` vs `403`)
 *   5. HTTPS Security Guarantees (Confidentiality, Integrity, Authentication)
 *   6. Essential Security & Content-Negotiation Headers (HSTS, CSP, Compression)
 *
 * Followed by:
 *   7. Putting Everything Together (HTTP Router + Idempotency + Security Audit)
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 3.13-http-https-methods-status-codes-headers.js
 */

"use strict";

// ============================================================================
// CONCEPT 1: Evolution of HTTP (1.1 vs 2 vs 3) & Head-of-Line (HoL) Blocking
// ============================================================================
// Why did the web need HTTP/2 and HTTP/3? Because of **Head-of-Line Blocking**:
//
//   HTTP/1.1 (over TCP):
//     Conn 1: [GET /style.css -------- wait --------][GET /app.js]
//     * One request/response at a time per TCP connection (pipelining failed in
//       middleboxes). A slow `/api/feed` blocks everything behind it!
//     * Browser workaround: Open up to ~6 parallel TCP connections per origin
//       (and bundle/sprite assets).
//
//   HTTP/2 (over TLS + single TCP connection):
//     Conn 1: [Stream1: style.css][Stream2: app.js][Stream1 cont.][Stream3: img]
//     * Binary framing + **Multiplexing**: dozens of streams interleave over
//       ONE TCP connection!
//     * **HPACK** header compression + stream prioritization.
//     * Catch: **TCP Head-of-Line Blocking**! Because all streams share one TCP
//       byte stream, losing ONE TCP packet stalls ALL HTTP/2 streams until TCP
//       retransmits it.
//
//   HTTP/3 (over QUIC + UDP):
//     UDP/QUIC: Stream 1 (packet lost -> pauses ONLY Stream 1)
//               Stream 2 (unaffected -> delivers immediately!)
//     * Moves transport into user-space QUIC over UDP with built-in TLS 1.3.
//     * **Connection Migration**: Uses a Connection ID instead of `(IP, port)`,
//       so switching Wi-Fi -> 5G doesn't drop your active connection!
//
//   +-------------------+-----------------+------------------+-------------------+
//   | Feature           | HTTP/1.1        | HTTP/2           | HTTP/3            |
//   +-------------------+-----------------+------------------+-------------------+
//   | Transport         | TCP             | TCP              | QUIC (over UDP)   |
//   | Wire Format       | Plain text      | Binary frames    | Binary frames     |
//   | Multiplexing      | No (~6 TCP conn)| Yes (1 TCP conn) | Yes (independent) |
//   | Header Compress   | None            | HPACK            | QPACK             |
//   | HoL Blocking      | HTTP + TCP      | TCP only         | Eliminated!       |
//   +-------------------+-----------------+------------------+-------------------+

console.log("=== CONCEPT 1: HTTP/1.1 vs HTTP/2 vs HTTP/3 Packet Loss Impact ===");
{
  function simulatePacketLoss(protocol, totalStreams, lostPacketStream) {
    if (protocol === "HTTP/1.1") {
      return { protocol, blockedStreams: totalStreams, note: "Serial per socket; 6-socket cap causes queueing" };
    }
    if (protocol === "HTTP/2") {
      return { protocol, blockedStreams: totalStreams, note: "1 lost TCP packet stalls ALL multiplexed streams" };
    }
    return {
      protocol,
      blockedStreams: 1,
      note: `Only stream #${lostPacketStream} waits for retransmit; ${totalStreams - 1} streams continue`,
    };
  }

  console.table([
    simulatePacketLoss("HTTP/1.1", 6, 1),
    simulatePacketLoss("HTTP/2", 6, 1),
    simulatePacketLoss("HTTP/3", 6, 1),
  ]);
}

// ============================================================================
// CONCEPT 2: HTTP Request/Response Anatomy & Statelessness
// ============================================================================
// HTTP is **stateless** at the protocol level: each request carries everything
// the server needs (URL, headers, cookies/tokens, body). Session continuity is
// layered *on top* via cookies or `Authorization` headers.
//
// Request Structure:
//   POST /api/v1/orders HTTP/1.1        <-- Request Line (Method + Target + Version)
//   Host: shop.example.com             <-- Required in HTTP/1.1 (virtual hosting)
//   Content-Type: application/json     <-- Payload media type
//   Authorization: Bearer eyJhbG...    <-- Stateless auth credential
//   Content-Length: 27                 <-- Body byte length
//                                      <-- Blank line (\r\n) separates headers/body
//   {"itemId":42,"quantity":1}         <-- Optional Request Body
//
// Response Structure:
//   HTTP/1.1 201 Created               <-- Status Line (Version + Code + Reason)
//   Location: /api/v1/orders/9001      <-- URI of newly created resource
//   Content-Type: application/json
//   Cache-Control: no-store
//
//   {"orderId":9001}

console.log("\n=== CONCEPT 2: HTTP Message Formatter ===");
{
  function formatHttpRequest({ method, path, host, headers = {}, body = null }) {
    const lines = [`${method.toUpperCase()} ${path} HTTP/1.1`, `Host: ${host}`];
    const bodyStr = body ? JSON.stringify(body) : "";
    for (const [k, v] of Object.entries(headers)) lines.push(`${k}: ${v}`);
    if (bodyStr) lines.push(`Content-Length: ${Buffer.byteLength(bodyStr)}`);
    lines.push("", bodyStr);
    return lines.join("\r\n");
  }

  console.log(
    formatHttpRequest({
      method: "POST",
      path: "/api/orders",
      host: "shop.example.com",
      headers: { "Content-Type": "application/json" },
      body: { itemId: 42 },
    })
  );
}

// ============================================================================
// CONCEPT 3: HTTP Methods — Safety, Idempotency & Safe Retries
// ============================================================================
// Two properties determine what browsers, CDNs, and retry logic are allowed to do:
//
//   1. **Safe Method**: Read-only; MUST NOT mutate server resource state.
//      (`GET`, `HEAD`, `OPTIONS`, `TRACE`). Every safe method is automatically
//      idempotent, and safe requests can be prefetched/cached aggressively.
//   2. **Idempotent Method**: Executing the exact same request 1 time or 10 times
//      leaves the server in the **same state** (note: response code can still
//      differ, e.g., first `DELETE /item/5` -> `200`, second -> `404`, yet the
//      resource remains deleted!).
//
//   +---------+------+------------+---------------+-------------------------------+
//   | Method  | Safe | Idempotent | Request Body? | Typical Semantics             |
//   +---------+------+------------+---------------+-------------------------------+
//   | GET     | Yes  | Yes        | No (discour.) | Read resource                 |
//   | HEAD    | Yes  | Yes        | No            | Headers only (check size/ETag)|
//   | OPTIONS | Yes  | Yes        | No            | Supported methods / CORS      |
//   | PUT     | No   | Yes        | Yes           | Full replace at known URI     |
//   | DELETE  | No   | Yes        | Optional      | Remove resource               |
//   | POST    | No   | NO!        | Yes           | Create child / non-idempotent |
//   | PATCH   | No   | Depends    | Yes           | Partial update (not guaranteed|
//   |         |      |            |               | e.g., `{ inc: 1 }` vs `{x: 5}`|
//   +---------+------+------------+---------------+-------------------------------+
//
// Why this matters in production (Network Retries):
//   If a mobile client sends `POST /charge-card` and the response drops on a
//   tunnel, retrying blindly charges the customer TWICE!
//   Solution: Send `Idempotency-Key: <uuid>` on `POST` so the server caches the
//   first result for that key and returns the saved receipt on retries.

console.log("\n=== CONCEPT 3: Idempotency-Key Deduplication Simulator ===");
{
  class PaymentEndpoint {
    constructor() {
      this.processedKeys = new Map();
      this.charges = [];
    }
    postCharge(amount, idempotencyKey) {
      if (idempotencyKey && this.processedKeys.has(idempotencyKey)) {
        return { ...this.processedKeys.get(idempotencyKey), replayed: true };
      }
      const receipt = { chargeId: `ch_${this.charges.length + 1}`, amount, replayed: false };
      this.charges.push(receipt);
      if (idempotencyKey) this.processedKeys.set(idempotencyKey, receipt);
      return receipt;
    }
  }

  const api = new PaymentEndpoint();
  console.log("1st attempt (network drops reply):", api.postCharge(500, "uuid-abc-123"));
  console.log("2nd attempt (safe client retry):", api.postCharge(500, "uuid-abc-123"));
  console.log("Total actual charges in DB     :", api.charges.length);
}

// ============================================================================
// CONCEPT 4: Status Code Families & Tricky Pairs
// ============================================================================
//   1xx Informational : `100 Continue`, `101 Switching Protocols` (WebSocket)
//   2xx Success       : `200 OK`, `201 Created`, `202 Accepted` (async job queued),
//                       `204 No Content` (DELETE/PUT with empty body)
//   3xx Redirection   : `301`/`308` (Permanent), `302`/`307` (Temporary),
//                       `304 Not Modified` (cache revalidation)
//   4xx Client Error  : `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`,
//                       `404 Not Found`, `409 Conflict`, `422 Unprocessable Content`,
//                       `429 Too Many Requests` (read `Retry-After`)
//   5xx Server Error  : `500 Internal Server Error`, `502 Bad Gateway` (upstream
//                       returned garbage), `503 Service Unavailable` (overload/maint),
//                       `504 Gateway Timeout` (upstream timed out)
//
// Two Classic Interview Traps:
//   Trap 1 — `301`/`302` vs `307`/`308`:
//     Historical browsers rewrote `POST` -> `GET` when following `301` or `302`
//     (dropping the request body!). `307 Temporary Redirect` and `308 Permanent
//     Redirect` STRICTLY preserve the original method and body (`POST` stays `POST`).
//
//   Trap 2 — `401 Unauthorized` vs `403 Forbidden`:
//     * `401` actually means **Unauthenticated** ("Who are you? Missing or
//       expired token/cookie; include `WWW-Authenticate`").
//     * `403` means **Authenticated, but Forbidden** ("I know who you are, and
//       your role lacks permission; re-logging in won't help").

console.log("\n=== CONCEPT 4: Redirect Method Preservation (`301/302` vs `307/308`) ===");
{
  function simulateRedirect(statusCode, originalMethod) {
    const strictPreserve = statusCode === 307 || statusCode === 308;
    const nextMethod =
      strictPreserve || originalMethod === "GET" || originalMethod === "HEAD"
        ? originalMethod
        : "GET";
    return {
      statusCode,
      permanent: statusCode === 301 || statusCode === 308,
      originalMethod,
      nextMethod,
      bodyDropped: nextMethod !== originalMethod,
    };
  }

  console.table([301, 302, 307, 308].map((code) => simulateRedirect(code, "POST")));
}

// ============================================================================
// CONCEPT 5: HTTPS Guarantees (What TLS Actually Protects)
// ============================================================================
// Plain HTTP transmits headers, cookies, passwords, and HTML in cleartext —
// any router, public Wi-Fi, or ISP in between can read or inject scripts into it.
//
// HTTPS (HTTP over TLS) guarantees THREE properties:
//   1. **Confidentiality**: Symmetric encryption (AES-GCM / ChaCha20) hides
//      URL paths, query strings, headers, cookies, and body from eavesdroppers.
//      (Note: DNS/SNI hostnames can still be visible unless Encrypted ClientHello
//       / DoH are used, so never treat domain names as secret!)
//   2. **Integrity**: AEAD authentication tags detect even a single flipped bit
//      or injected ad/malware script in transit.
//   3. **Authentication**: Server presents an X.509 certificate signed by a
//      trusted Certificate Authority (CA), proving you're talking to the real
//      `bank.com` and not a MitM impersonator.

console.log("\n=== CONCEPT 5: HTTPS Security Guarantees ===");
{
  console.log("1. Confidentiality -> Payload encrypted (ISP sees domain/IP, NOT URL path/cookies/body)");
  console.log("2. Integrity       -> AEAD tag rejects tampered packets in transit");
  console.log("3. Authentication  -> CA-signed X.509 cert verifies server identity");
}

// ============================================================================
// CONCEPT 6: Essential Security & Compression Headers
// ============================================================================
// Hardening Headers every production web server should evaluate:
//   - `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`
//     (HSTS): Forces browsers to upgrade `http://` -> `https://` *before* even
//     sending a packet (stops SSL-stripping attacks).
//   - `Content-Security-Policy: default-src 'self'; frame-ancestors 'none'`
//     (CSP): Restricts where scripts/styles/connections can load from (primary
//     XSS defense) and blocks framing (clickjacking defense, replacing `X-Frame-Options`).
//   - `X-Content-Type-Options: nosniff`:
//     Stops browsers from MIME-sniffing a `.txt` or uploaded avatar as `text/html`
//     or `application/javascript`.
//   - `Referrer-Policy: strict-origin-when-cross-origin`:
//     Sends full URL on same-origin, only origin (`https://app.com`) on
//     cross-origin HTTPS, and nothing on HTTPS -> HTTP downgrades.
//
// Content Negotiation & Compression:
//   Client sends `Accept-Encoding: gzip, deflate, br, zstd`.
//   Server compresses text (`HTML`, `CSS`, `JS`, `JSON`, `SVG`) with Brotli (`br`,
//   ~15–20% smaller than `gzip`) or `zstd`, responds with `Content-Encoding: br`
//   and `Vary: Accept-Encoding`. Never re-compress already-compressed binaries
//   (`.jpg`, `.png`, `.woff2`, `.mp4`) — it wastes CPU and can inflate size!

console.log("\n=== CONCEPT 6: Production Security Header Auditor ===");
{
  function auditSecurityHeaders(headers = {}) {
    const lower = Object.fromEntries(
      Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])
    );
    const rules = [
      ["strict-transport-security", "HSTS prevents HTTP downgrade / SSL stripping"],
      ["content-security-policy", "CSP mitigates XSS & clickjacking (frame-ancestors)"],
      ["x-content-type-options", "nosniff stops MIME-type confusion attacks"],
      ["referrer-policy", "Prevents leaking URL query tokens in Referer"],
    ];
    return rules.map(([name, purpose]) => ({
      header: name,
      status: lower[name] ? "PRESENT" : "MISSING",
      value: lower[name] || "-",
      purpose,
    }));
  }

  console.table(
    auditSecurityHeaders({
      "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
      "X-Content-Type-Options": "nosniff",
    })
  );
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Cohesive HTTP request validator checking method semantics, auth status codes
// (`401` vs `403`), compression negotiation, and security headers.

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  function simulateHttpHandler(req) {
    if (!req.authUser) {
      return { status: 401, headers: { "WWW-Authenticate": "Bearer" }, body: { error: "Unauthenticated" } };
    }
    if (req.method === "DELETE" && req.authUser.role !== "admin") {
      return { status: 403, headers: {}, body: { error: "Forbidden: admin role required" } };
    }
    const acceptEnc = (req.headers?.["accept-encoding"] || "").toLowerCase();
    const chosenEnc = acceptEnc.includes("br") ? "br" : acceptEnc.includes("gzip") ? "gzip" : "identity";

    return {
      status: req.method === "POST" ? 201 : 200,
      headers: {
        "Content-Encoding": chosenEnc,
        Vary: "Accept-Encoding",
        "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
        "X-Content-Type-Options": "nosniff",
      },
      body: { ok: true, method: req.method },
    };
  }

  console.log("No token        ->", simulateHttpHandler({ method: "GET" }));
  console.log("Non-admin DELETE->", simulateHttpHandler({ method: "DELETE", authUser: { role: "viewer" } }));
  console.log("Valid POST + br ->", simulateHttpHandler({ method: "POST", authUser: { role: "admin" }, headers: { "accept-encoding": "gzip, br" } }));
}

// Concept Summary Table:
//   +---------------------------+----------------------------------------------+
//   | Topic                     | Core Rule                                    |
//   +---------------------------+----------------------------------------------+
//   | HTTP/2 vs HTTP/3          | H2 solves HTTP HoL; H3/QUIC solves TCP HoL   |
//   | Safe vs Idempotent        | GET/HEAD/OPT safe; PUT/DELETE idempotent     |
//   | `301/302` vs `307/308`    | 307/308 strictly preserve POST method & body |
//   | `401` vs `403`            | 401 = who are you?; 403 = no permission      |
//   | HTTPS (TLS)               | Confidentiality + Integrity + Authentication |
//   | HSTS / CSP / nosniff      | Defense-in-depth browser security headers    |
//   +---------------------------+----------------------------------------------+

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. DNS, TCP & TLS Handshake Mechanics   (See 3.14-dns-tcp-tls-handshake-cdn.js)
//   2. HTTP Caching & `Vary` Headers        (See 3.09-caching-and-browser-caching.js)
//   3. CORS, Preflight & `OPTIONS`          (See 3.12-cors-preflight-and-same-origin-policy.js)
//   4. WebSockets & SSE over HTTP/2         (See 3.11-websockets-and-server-sent-events.js)
//   5. Cookies (`HttpOnly`, `SameSite`)     (See 3.08-browser-storage.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Answers Before Checking!)
// ============================================================================
// Q1: Why does HTTP/2 still suffer from Head-of-Line blocking on lossy mobile
//     networks while HTTP/3 does not?
//     -> HTTP/2 multiplexes all streams over a single TCP connection (1 lost TCP
//        packet stalls all streams); HTTP/3 uses QUIC over UDP with independent
//        per-stream delivery.
//
// Q2: Which HTTP status code should an API return for a permanent redirect that
//     MUST keep `POST` as `POST`?
//     -> `308 Permanent Redirect`.
//
// Q3: What is the difference between `401` and `403`?
//     -> `401` = unauthenticated (missing/invalid credentials); `403` =
//        authenticated, but lacks authorization/permissions.
//
// Q4: Why is `DELETE /users/10` considered idempotent even if the 1st call
//     returns `200` and the 2nd returns `404`?
//     -> Idempotency measures *server state*, not identical response codes:
//        user 10 stays deleted after 1 or N calls.
//
// Q5: Why should `Content-Encoding: br` always be paired with `Vary: Accept-Encoding`?
//     -> So a shared cache/CDN does not serve a Brotli-compressed body to a
//        client that only supports `gzip` or uncompressed payloads.
//
// Q6 (Coding): Write a small helper `isSafeRetry(method, headers)` that returns
//     true only if a failed network request is safe to automatically retry.

console.log("\n=== SECTION 9: Quiz Verification (Safe Automatic Retry Check) ===");
{
  const IDEMPOTENT_METHODS = new Set(["GET", "HEAD", "OPTIONS", "PUT", "DELETE"]);

  function isSafeRetry(method, headers = {}) {
    const upper = method.toUpperCase();
    if (IDEMPOTENT_METHODS.has(upper)) return true;
    const hasIdempotencyKey = Object.keys(headers).some(
      (k) => k.toLowerCase() === "idempotency-key" && Boolean(headers[k])
    );
    return upper === "POST" && hasIdempotencyKey;
  }

  console.log("GET                    ->", isSafeRetry("GET"));
  console.log("POST (no key)          ->", isSafeRetry("POST"));
  console.log("POST (Idempotency-Key) ->", isSafeRetry("POST", { "Idempotency-Key": "k-99" }));
}
