/**
 * ============================================================================
 * 3.11 WebSockets & Server-Sent Events (SSE) — Complete Deep Explanation
 * ============================================================================
 *
 * Standard HTTP follows a strict client-driven request/response cycle: the
 * server cannot speak unless the client asks first. Real-time web apps (live
 * AI token streams, stock tickers, multiplayer games, chat) break this limit
 * using Polling, Server-Sent Events (SSE), and WebSockets.
 *
 * We will break this topic into 6 core concepts:
 *   1. Real-Time Communication Models (Short Polling, Long Polling, SSE, WebSockets)
 *   2. How the WebSocket HTTP Upgrade Handshake Works (`101 Switching Protocols`)
 *   3. Server-Sent Events (`EventSource`) Wire Protocol & Auto-Recovery
 *   4. Choosing SSE vs WebSockets in Production (Architecture & Proxy Realities)
 *   5. Connection Resilience: Heartbeats, Exponential Backoff + Jitter, Thundering Herd
 *   6. Scaling & Backpressure (`bufferedAmount`, HTTP/1.1 6-Connection Limit, Pub/Sub)
 *
 * Followed by:
 *   7. Putting Everything Together (SSE Parser + WS Upgrade + Reconnect Simulator)
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 3.11-websockets-and-server-sent-events.js
 */

"use strict";

const crypto = require("crypto");

// ============================================================================
// CONCEPT 1: The Evolution of Real-Time Web Communication
// ============================================================================
// Before WebSockets and SSE, developers emulated "push" over plain HTTP:
//
//   1. Short Polling (Client asks every N seconds):
//      Client -> GET /msgs -> 200 []  (waste)
//      Client -> GET /msgs -> 200 []  (waste)
//      Client -> GET /msgs -> 200 [new!]
//      Pros: Dead simple, stateless. Cons: High latency, battery/server waste.
//
//   2. Long Polling (Comet):
//      Client -> GET /msgs (server HOLDS socket open until data arrives or timeout)
//      Server -> 200 [new!] -> Client IMMEDIATELY opens next GET /msgs.
//      Pros: Works through every legacy proxy. Cons: Header overhead per message.
//
//   3. Server-Sent Events (SSE via `new EventSource(url)`):
//      Client opens ONE long-lived HTTP GET (`Accept: text/event-stream`).
//      Server pushes UTF-8 event chunks (`data: ...\n\n`) whenever ready.
//      Direction: Unidirectional (Server -> Client).
//
//   4. WebSockets (`new WebSocket("wss://...")`):
//      Starts as HTTP/1.1 GET, upgrades to a raw persistent TCP framing protocol.
//      Direction: Full-duplex bidirectional (Client <-> Server simultaneously).
//
//   +-------------------+-----------------+------------------+-------------------+
//   | Feature           | Short/Long Poll | SSE (EventSource)| WebSockets        |
//   +-------------------+-----------------+------------------+-------------------+
//   | Direction         | Half-duplex     | Server -> Client | Full-Duplex (<->) |
//   | Protocol          | Plain HTTP      | Plain HTTP       | WS / WSS (TCP)    |
//   | Binary Data?      | Yes (fetch)     | NO (UTF-8 text)  | YES (ArrayBuffer) |
//   | Auto-Reconnect?   | Manual          | Built-in!        | NO (manual code)  |
//   | Last-Event-ID?    | Manual          | Built-in!        | NO (manual code)  |
//   | HTTP/2 Multiplex? | Yes             | Yes (100+ streams| Separate TCP conn |
//   |                   |                 | over 1 TCP conn) | (RFC 8441 rare)   |
//   +-------------------+-----------------+------------------+-------------------+

console.log("=== CONCEPT 1: Real-Time Transport Selection ===");
{
  function chooseTransport({ bidirectional, binaryFrames, needsAutoReconnect }) {
    if (bidirectional || binaryFrames) return "WebSockets (wss://)";
    if (needsAutoReconnect) return "Server-Sent Events (SSE / EventSource)";
    return "HTTP Long Polling / SSE";
  }

  console.table([
    { app: "ChatGPT / LLM token streaming", choice: chooseTransport({ bidirectional: false, binaryFrames: false, needsAutoReconnect: true }) },
    { app: "Live stock price ticker", choice: chooseTransport({ bidirectional: false, binaryFrames: false, needsAutoReconnect: true }) },
    { app: "Multiplayer game / Figma cursors", choice: chooseTransport({ bidirectional: true, binaryFrames: true, needsAutoReconnect: false }) },
  ]);
}

// ============================================================================
// CONCEPT 2: How the WebSocket HTTP Upgrade Handshake Works
// ============================================================================
// WebSockets do NOT start out as raw TCP sockets — they bootstrap over HTTP
// port 80 (`ws://`) or 443 (`wss://`) so corporate firewalls and proxies let
// the initial connection pass!
//
// Handshake Diagram:
//   Client                                               Server
//      |                                                   |
//      |--- GET /chat HTTP/1.1 --------------------------->|
//      |    Host: chat.example.com                         |
//      |    Upgrade: websocket                             |
//      |    Connection: Upgrade                            |
//      |    Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==    |
//      |    Sec-WebSocket-Version: 13                      |
//      |                                                   |
//      |    (Server concatenates Key + RFC 6455 Magic GUID |
//      |     "258EAFA5-E914-47DA-95CA-C5AB0DC85B11",       |
//      |     hashes with SHA-1, and Base64-encodes result) |
//      |                                                   |
//      |<-- HTTP/1.1 101 Switching Protocols --------------|
//      |    Upgrade: websocket                             |
//      |    Connection: Upgrade                            |
//      |    Sec-WebSocket-Accept: s3pPLMBiTxaQ9kYGzzhZRbK+xOo=
//      |                                                   |
//      |====== Persistent Full-Duplex WS Frames (<==>) ====|
//
// Why `Sec-WebSocket-Key` + Magic GUID exist:
//   It is NOT encryption! It proves to the browser that the server genuinely
//   understands the WebSocket protocol (preventing cross-protocol caching or
//   mistakenly talking to a plain HTTP server).

console.log("\n=== CONCEPT 2: RFC 6455 WebSocket Accept Key Calculation ===");
{
  const WS_MAGIC_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";

  function computeWebSocketAccept(clientKey) {
    return crypto
      .createHash("sha1")
      .update(clientKey + WS_MAGIC_GUID)
      .digest("base64");
  }

  // Official RFC 6455 test vector!
  const sampleClientKey = "dGhlIHNhbXBsZSBub25jZQ==";
  const acceptHeader = computeWebSocketAccept(sampleClientKey);
  console.log("Client Sec-WebSocket-Key   :", sampleClientKey);
  console.log("Server Sec-WebSocket-Accept:", acceptHeader);
  console.log("Matches RFC 6455 expected? :", acceptHeader === "s3pPLMBiTxaQ9kYGzzhZRbK+xOo=");
}

// ============================================================================
// CONCEPT 3: Server-Sent Events (SSE) Wire Protocol & `Last-Event-ID`
// ============================================================================
// SSE uses plain HTTP with `Content-Type: text/event-stream` and
// `Cache-Control: no-cache`. Events are plain text blocks separated by `\n\n`:
//
//   : heartbeat comment (ignored by EventSource, keeps TCP alive)
//   retry: 5000
//   id: 101
//   event: token
//   data: {"text":"Hello "}
//
//   id: 102
//   event: token
//   data: {"text":"World!"}
//
// Four Standard SSE Fields:
//   - `data:`  Payload line (multiple consecutive `data:` lines join with `\n`).
//   - `event:` Custom event name (default is `"message"`, listened via
//              `es.addEventListener("token", ...)`).
//   - `id:`    Monotonic event ID remembered by the browser.
//   - `retry:` Tells the browser how many ms to wait before auto-reconnecting.
//
// Built-in Drop Recovery:
//   If Wi-Fi blinks, `EventSource` automatically waits `retry` ms and sends:
//     `GET /events` + header `Last-Event-ID: 102`
//   so the server can replay missed events starting from 103!
//
// Note on Custom Auth Headers:
//   Native `new EventSource(url)` does NOT accept custom `Authorization` headers
//   (it uses cookies/query params). To send `Authorization: Bearer ...` for SSE
//   (very common in LLM APIs), engineers use `fetch()` + `ReadableStream` +
//   `TextDecoder` and parse the `text/event-stream` chunks themselves!

console.log("\n=== CONCEPT 3: SSE Wire Protocol Parser ===");
{
  function parseSseStream(rawText) {
    const blocks = rawText.trim().split(/\r?\n\r?\n/);
    const events = [];
    let lastEventId = null;
    let retryMs = 3000;

    for (const block of blocks) {
      const evt = { id: null, event: "message", data: [] };
      for (const line of block.split(/\r?\n/)) {
        if (!line || line.startsWith(":")) continue; // Comment / keep-alive line
        const colonIdx = line.indexOf(":");
        const field = colonIdx === -1 ? line : line.slice(0, colonIdx);
        let value = colonIdx === -1 ? "" : line.slice(colonIdx + 1);
        if (value.startsWith(" ")) value = value.slice(1);

        if (field === "id") {
          evt.id = value;
          lastEventId = value;
        } else if (field === "event") {
          evt.event = value;
        } else if (field === "data") {
          evt.data.push(value);
        } else if (field === "retry" && /^\d+$/.test(value)) {
          retryMs = Number(value);
        }
      }
      if (evt.data.length > 0) {
        events.push({ id: evt.id, event: evt.event, data: evt.data.join("\n") });
      }
    }
    return { events, lastEventId, retryMs };
  }

  const raw = [
    ": keep-alive ping",
    "retry: 5000",
    "id: 101",
    "event: token",
    'data: {"text":"Hello "}',
    "",
    "id: 102",
    "event: token",
    'data: {"text":"World!"}',
  ].join("\n");

  console.log(parseSseStream(raw));
}

// ============================================================================
// CONCEPT 4: SSE vs WebSockets in Production
// ============================================================================
// Common Misconception:
//   "WebSockets are always better because they are newer/faster."
//   Reality:
//   1. If data flows 99% Server -> Client (notifications, AI streaming, logs,
//      dashboards) and client actions are normal REST `POST` calls, **SSE is
//      often superior**:
//      - Works over standard HTTP/2 & HTTP/3 (multiplexed!).
//      - Zero Upgrade handshake complexity for load balancers/firewalls.
//      - Built-in reconnect + `Last-Event-ID`.
//   2. Pick **WebSockets** when:
//      - Client sends frequent low-latency messages (> several times/sec), e.g.,
//        cursor sync, multiplayer state, live collaborative editing, audio/binary.
//      - You need binary frames (`ArrayBuffer`/`Blob`) without Base64 bloat.

console.log("\n=== CONCEPT 4: Framing Overhead & Directionality Summary ===");
{
  const comparison = [
    { metric: "WebSocket frame overhead", detail: "2–14 bytes per frame (after 101 upgrade)" },
    { metric: "SSE message overhead", detail: "HTTP headers once; ~6+ bytes ('data: \\n\\n') per event" },
    { metric: "Corporate proxy friendliness", detail: "SSE > WebSockets (some proxies strip Upgrade headers)" },
    { metric: "Binary payloads", detail: "WebSockets native; SSE requires Base64 text encoding" },
  ];
  console.table(comparison);
}

// ============================================================================
// CONCEPT 5: Resilience — Heartbeats, Exponential Backoff & Jitter
// ============================================================================
// Two classic production failures with persistent connections:
//
//   1. Silent Half-Open Drops:
//      Load balancers, NAT routers, and mobile carriers silently drop idle TCP
//      connections after 30–60 seconds without sending a TCP `FIN`.
//      Fix: Send periodic `ping`/`pong` (WebSocket control frames or JSON
//      `{ type: "ping" }` / SSE `: keepalive\n\n`) every 20–30s; if `pong` is
//      missed, close and reconnect.
//
//   2. Thundering Herd on Server Restart:
//      Suppose 50,000 WebSocket clients disconnect when a server restarts and
//      every client reconnects at `setTimeout(connect, 1000)` -> 50,000 clients
//      DDoS your server simultaneously every 1 second!
//      Fix: **Exponential Backoff + Random Jitter**:
//        `delay = min(maxMs, baseMs * 2^attempt) + randomJitter`
//      Spreads reconnect waves smoothly across time.

console.log("\n=== CONCEPT 5: Exponential Backoff + Full Jitter ===");
{
  function computeReconnectDelayMs(attempt, { baseMs = 500, maxMs = 30000, jitterRatio = 0.3 } = {}) {
    const exp = Math.min(maxMs, baseMs * 2 ** attempt);
    const jitter = exp * jitterRatio * (Math.random() * 2 - 1);
    return Math.max(0, Math.round(exp + jitter));
  }

  for (let attempt = 0; attempt < 6; attempt++) {
    console.log(`Attempt ${attempt}: ~${computeReconnectDelayMs(attempt)} ms`);
  }
}

// ============================================================================
// CONCEPT 6: Connection Limits & Backpressure
// ============================================================================
// 6.1 The HTTP/1.1 6-Connection-Per-Origin Trap (SSE):
//   Browsers limit HTTP/1.1 connections to **6 per origin**. If a user opens
//   6 tabs and each tab opens an `EventSource` over HTTP/1.1, tab #7 hangs!
//   Fixes:
//     - Serve SSE over **HTTP/2** (multiplexes ~100+ streams on 1 TCP socket).
//     - Or funnel all tabs through one **SharedWorker**.
//   (WebSockets do NOT count toward the 6-connection HTTP/1.1 pool, though
//   browsers still enforce an overall WebSocket limit.)
//
// 6.2 WebSocket Backpressure (`ws.bufferedAmount`):
//   If you send data faster than the client's network can drain, outbound
//   frames pile up in RAM and can crash the tab or Node server. Always check
//   `ws.bufferedAmount` (bytes queued, not yet written to socket) and pause or
//   drop stale frames when it exceeds a threshold!

console.log("\n=== CONCEPT 6: Backpressure Guard Simulation ===");
{
  function sendWithBackpressure(mockSocket, payloadBytes, maxBufferBytes = 64 * 1024) {
    if (mockSocket.bufferedAmount + payloadBytes > maxBufferBytes) {
      return { sent: false, action: "DROPPED_OR_PAUSED (backpressure)", bufferedAmount: mockSocket.bufferedAmount };
    }
    mockSocket.bufferedAmount += payloadBytes;
    return { sent: true, action: "QUEUED_TO_SOCKET", bufferedAmount: mockSocket.bufferedAmount };
  }

  const sock = { bufferedAmount: 60000 };
  console.log("Send 2 KB :", sendWithBackpressure(sock, 2048));
  console.log("Send 10 KB:", sendWithBackpressure(sock, 10240));
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Safe environment guards + simulated real-time client manager handling
// SSE stream parsing, WS upgrade validation, and backoff scheduling.

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  function createRealtimeGuards(sseUrl, wsUrl) {
    const hasEventSource = typeof EventSource !== "undefined";
    const hasWebSocket = typeof WebSocket !== "undefined";
    if (!hasEventSource && !hasWebSocket) {
      return {
        runtime: "Node.js",
        status: `Guarded browser-only EventSource(${sseUrl}) & WebSocket(${wsUrl})`,
      };
    }
    return { hasEventSource, hasWebSocket };
  }

  console.log("Browser API guard check:", createRealtimeGuards("/events", "wss://example.com/ws"));
}

// Concept Summary Table:
//   +------------------------+------------------------------------------------+
//   | Concept                | Core Mechanism                                 |
//   +------------------------+------------------------------------------------+
//   | Short / Long Polling   | Client-initiated repeated HTTP requests        |
//   | SSE (EventSource)      | HTTP `text/event-stream`, auto-reconnect + ID  |
//   | WebSocket Handshake    | HTTP `101 Switching Protocols` + SHA-1 Accept  |
//   | Backoff + Jitter       | Prevents thundering herd reconnect storms      |
//   | HTTP/2 for SSE         | Avoids HTTP/1.1 6-connection-per-origin hang   |
//   | `ws.bufferedAmount`    | Detects slow consumer backpressure             |
//   +------------------------+------------------------------------------------+

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. HTTP/1.1 vs HTTP/2 vs HTTP/3        (See 3.13-http-https-methods-status-codes-headers.js)
//   2. Shared Workers Across Tabs          (See 3.10-service-workers-web-workers-shared-workers.js)
//   3. TCP, TLS & Connection Reuse         (See 3.14-dns-tcp-tls-handshake-cdn.js)
//   4. CORS & Cross-Origin Streams         (See 3.12-cors-preflight-and-same-origin-policy.js)
//   5. Network Waterfall & WS Frames       (See 3.15-browser-devtools-skills.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Answers Before Checking!)
// ============================================================================
// Q1: Why can't `new EventSource()` send binary `ArrayBuffer` frames directly?
//     -> SSE's `text/event-stream` wire format is strictly UTF-8 text.
//
// Q2: What HTTP status code indicates a successful WebSocket upgrade?
//     -> `101 Switching Protocols`.
//
// Q3: You deploy SSE over HTTP/1.1 and users complain the 7th browser tab
//     freezes while loading. Why?
//     -> HTTP/1.1 limits browsers to ~6 concurrent TCP connections per origin;
//        6 open SSE streams exhaust the pool. Fix with HTTP/2 or SharedWorker.
//
// Q4: What header does `EventSource` send automatically when reconnecting?
//     -> `Last-Event-ID` containing the last received `id:` value.
//
// Q5: Why add random jitter to exponential backoff on WebSocket reconnect?
//     -> So thousands of clients disconnected at once don't retry in lockstep
//        and create a thundering herd DDoS on your servers.
//
// Q6 (Coding): Write a small `formatSseEvent({ id, event, data })` serializer
//     that formats multiline `data` safely according to the SSE spec.

console.log("\n=== SECTION 9: Quiz Verification (SSE Serializer) ===");
{
  function formatSseEvent({ id, event, data }) {
    const lines = [];
    if (id !== undefined && id !== null) lines.push(`id: ${id}`);
    if (event) lines.push(`event: ${event}`);
    const payload = typeof data === "string" ? data : JSON.stringify(data);
    for (const dataLine of payload.split(/\r?\n/)) {
      lines.push(`data: ${dataLine}`);
    }
    return lines.join("\n") + "\n\n";
  }

  console.log(formatSseEvent({ id: 7, event: "chat", data: "Line 1\nLine 2" }));
}
