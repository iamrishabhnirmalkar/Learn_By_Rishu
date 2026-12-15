/**
 * @fileoverview 3.13 HTTP, HTTPS, Methods, Status Codes, Headers
 * @topic 3.13 HTTP, HTTPS, Methods, Status Codes, Headers
 * @summary Covers HTTP/1.1 vs HTTP/2 vs HTTP/3 (QUIC), method safety and
 *          idempotency, status codes (301/302/307/308, 401/403, etc.), HTTPS
 *          guarantees, and essential security/compression headers.
 */

"use strict";

/* ============================================================================
 * Q1. Compare HTTP/1.1, HTTP/2, and HTTP/3.
 * ============================================================================
 * Answer:
 * - HTTP/1.1: Plain-text headers; 1 request at a time per TCP connection
 *   (pipelining failed in practice), causing HTTP Head-of-Line (HoL) blocking.
 *   Browsers open ~6 TCP connections per origin as a workaround.
 * - HTTP/2 (over TLS + TCP):
 *   Binary framing, Multiplexing (many concurrent request/response streams over
 *   1 TCP connection), Stream prioritization, HPACK header compression.
 *   Still suffers from *TCP* Head-of-Line blocking if 1 TCP packet is lost!
 * - HTTP/3 (over QUIC + UDP):
 *   Independent streams inside QUIC so packet loss in stream A does NOT stall
 *   stream B! Built-in TLS 1.3 (faster 1-RTT / 0-RTT handshake) and seamless
 *   connection migration (Wi-Fi -> 5G via Connection ID).
 */

/* ============================================================================
 * Q2. Explain HTTP Method Safety vs Idempotency.
 * ============================================================================
 * Answer:
 * - Safe: Does not alter server state (`GET`, `HEAD`, `OPTIONS`). Safe methods
 *   are always idempotent.
 * - Idempotent: Repeating the exact same request N times produces the same
 *   server state as calling it once (`GET`, `HEAD`, `PUT`, `DELETE`, `OPTIONS`).
 *   - `PUT /users/42` (full replace) is idempotent.
 *   - `POST /orders` is NEITHER safe nor idempotent (creates duplicate orders
 *     unless an `Idempotency-Key` header is used).
 *   - `PATCH` is NOT guaranteed idempotent (e.g., `{ op: "increment" }`),
 *     though `{ name: "Rishu" }` can be.
 */

/* ============================================================================
 * Q3. Explain high-frequency interview Status Codes & tricky pairs.
 * ============================================================================
 * Answer:
 * - `200 OK` / `201 Created` (with `Location` header) / `204 No Content`.
 * - Redirects:
 *   * `301 Moved Permanently` & `302 Found`: Historical browsers may rewrite
 *     `POST` -> `GET` on redirect!
 *   * `307 Temporary Redirect` & `308 Permanent Redirect`: Strictly PRESERVE the
 *     original HTTP method (`POST` stays `POST`) and body!
 * - `304 Not Modified`: Cached copy is still valid.
 * - Auth trap:
 *   * `401 Unauthorized` = Unauthenticated ("Who are you? Missing/invalid token").
 *   * `403 Forbidden` = Authenticated, but lacks permission ("I know you, NO").
 * - `400` Bad Request, `404` Not Found, `409` Conflict, `429` Too Many Requests
 *   (respect `Retry-After` header).
 * - `500` Internal Server Error, `502` Bad Gateway (invalid upstream response),
 *   `503` Service Unavailable, `504` Gateway Timeout (upstream timed out).
 */

/* ============================================================================
 * Q4. What security guarantees does HTTPS provide, and what headers harden it?
 * ============================================================================
 * Answer:
 * HTTPS (HTTP over TLS) provides three guarantees:
 * 1. Confidentiality (encryption against eavesdropping),
 * 2. Integrity (MAC/AEAD detects tampering in transit),
 * 3. Authentication (X.509 certificate verifies server identity).
 *
 * Critical Security Headers:
 * - `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`
 *   (HSTS: forces browser to upgrade HTTP -> HTTPS locally).
 * - `Content-Security-Policy` (CSP): Restricts allowed script/style/connect
 *   sources (`default-src 'self'`; mitigate XSS).
 * - `X-Content-Type-Options: nosniff`: Prevents MIME-type sniffing attacks.
 * - `Referrer-Policy: strict-origin-when-cross-origin`: Avoids leaking query
 *   tokens in `Referer`.
 * - `Content-Security-Policy: frame-ancestors 'none'` (replaces `X-Frame-Options: DENY`
 *   for Clickjacking defense).
 */

/* ============================================================================
 * Q5. How does HTTP content negotiation & compression (`Accept-Encoding`) work?
 * ============================================================================
 * Answer:
 * Browser sends `Accept-Encoding: gzip, deflate, br, zstd`. Server compresses
 * text assets (`HTML`, `CSS`, `JS`, `JSON`) with Brotli (`br`, typically
 * 15–20% smaller than gzip) or `zstd`, sets `Content-Encoding: br`, and MUST
 * include `Vary: Accept-Encoding` for shared caches. (Already-compressed
 * formats like JPEG/PNG/WOFF2 should NOT be re-gzipped.)
 */

// ============================================================================
// Runnable Simulation: HTTP Method Semantics, Redirects & Header Security Audit
// ============================================================================

const HTTP_METHOD_SPEC = {
  GET: { safe: true, idempotent: true, requestBody: false },
  HEAD: { safe: true, idempotent: true, requestBody: false },
  OPTIONS: { safe: true, idempotent: true, requestBody: false },
  POST: { safe: false, idempotent: false, requestBody: true },
  PUT: { safe: false, idempotent: true, requestBody: true },
  PATCH: { safe: false, idempotent: false, requestBody: true },
  DELETE: { safe: false, idempotent: true, requestBody: false },
};

function simulateRedirect(statusCode, originalMethod) {
  const preservesMethod = statusCode === 307 || statusCode === 308;
  const nextMethod =
    preservesMethod || originalMethod === "GET" || originalMethod === "HEAD"
      ? originalMethod
      : "GET";
  return {
    statusCode,
    originalMethod,
    nextMethod,
    permanent: statusCode === 301 || statusCode === 308,
  };
}

function auditSecurityHeaders(headers = {}) {
  const normalized = Object.fromEntries(
    Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])
  );
  const checks = [
    ["strict-transport-security", "HSTS enforces HTTPS"],
    ["content-security-policy", "CSP mitigates XSS & clickjacking"],
    ["x-content-type-options", "Prevents MIME sniffing ('nosniff')"],
    ["referrer-policy", "Controls Referer leakage"],
  ];

  return checks.map(([header, purpose]) => ({
    header,
    present: Boolean(normalized[header]),
    value: normalized[header] || "MISSING",
    purpose,
  }));
}

function runDemo() {
  console.log("=== 3.13 HTTP/HTTPS, Methods, Status Codes & Headers Demo ===");

  console.log("HTTP Methods Safety & Idempotency:");
  console.table(HTTP_METHOD_SPEC);

  console.log("Redirect Behavior for a POST request:");
  console.table([301, 302, 307, 308].map((code) => simulateRedirect(code, "POST")));

  console.log("Security Header Audit:");
  console.table(
    auditSecurityHeaders({
      "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
      "X-Content-Type-Options": "nosniff",
    })
  );
}

runDemo();
