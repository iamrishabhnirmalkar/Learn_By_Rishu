/**
 * ============================================================================
 * 3.14 DNS, TCP & TLS Handshake, CDN — Complete Deep Explanation
 * ============================================================================
 *
 * Before the browser can send a single byte of HTTP or parse one tag of HTML,
 * it must translate a hostname into an IP address (DNS), open a reliable stream
 * (TCP), establish an encrypted authenticated channel (TLS), and pull bytes
 * from the nearest edge server (CDN). Every extra Round-Trip Time (RTT) here
 * directly delays Time to First Byte (TTFB) and Largest Contentful Paint (LCP).
 *
 * We will break this topic into 6 core concepts:
 *   1. Hierarchical DNS Resolution (Browser -> OS -> Recursive -> Root -> TLD -> Auth)
 *   2. The TCP 3-Way Handshake, Congestion Window & TCP Slow Start (~14 KB Rule)
 *   3. Asymmetric vs Symmetric Crypto & TLS 1.2 (2-RTT) vs TLS 1.3 (1-RTT / 0-RTT)
 *   4. How CDNs Work: Edge PoPs, Anycast BGP Routing & Edge TLS Termination
 *   5. Connection Optimization: Keep-Alive, HTTP/2 Coalescing & `preconnect`
 *   6. End-to-End TTFB Latency Budget Breakdown (Cold Origin vs Warm CDN Edge)
 *
 * Followed by:
 *   7. Putting Everything Together (Full Cold-to-Warm Connection & TTFB Simulator)
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 3.14-dns-tcp-tls-handshake-cdn.js
 */

"use strict";

// ============================================================================
// CONCEPT 1: Hierarchical DNS Resolution (Domain Name -> IP Address)
// ============================================================================
// Humans remember `api.example.com`; IP routers need `93.184.216.34` (IPv4)
// or `2606:2800:220:1:...` (IPv6). DNS resolves names through a layered cache
// hierarchy before walking the global DNS tree:
//
//   Browser DNS Cache -> OS Hosts/Cache -> Recursive Resolver (ISP / 1.1.1.1 / 8.8.8.8)
//                                                 |
//                          (if uncached, iterative queries)
//                                                 v
//      1. Root Nameserver (`.`)        ---> "Ask `.com` TLD NS"
//      2. TLD Nameserver (`.com`)      ---> "Ask `ns1.example.com` Authoritative NS"
//      3. Authoritative Nameserver     ---> "api.example.com A 93.184.216.34 (TTL=300s)"
//
// Important DNS Record Types:
//   - `A`     : Maps hostname -> IPv4 address.
//   - `AAAA`  : Maps hostname -> IPv6 address (modern browsers race IPv6 & IPv4
//               via "Happy Eyeballs" RFC 8305 so broken IPv6 doesn't stall!).
//   - `CNAME` : Canonical alias (`www.site.com` -> `edge.cdn.net`). Note: each
//               un-cached CNAME hop can add another DNS lookup!
//   - `TTL`   : Seconds caches may keep the record before re-querying.
//
// Security Note:
//   Classic UDP port 53 DNS is unencrypted (ISPs see every domain). DoH (DNS
//   over HTTPS) and DoT (DNS over TLS) encrypt DNS queries to the resolver.

console.log("=== CONCEPT 1: Hierarchical DNS Cache & Iterative Lookup ===");
{
  class DnsResolver {
    constructor(records) {
      this.records = records;
      this.cache = new Map();
    }
    resolve(hostname, nowSec) {
      const cached = this.cache.get(hostname);
      if (cached && nowSec < cached.expiresAt) {
        return { hostname, ip: cached.ip, source: "DNS_CACHE_HIT", rtts: 0 };
      }
      const record = this.records[hostname];
      if (!record) return { hostname, ip: null, source: "NXDOMAIN", rtts: 1 };
      this.cache.set(hostname, { ip: record.ip, expiresAt: nowSec + record.ttl });
      return {
        hostname,
        ip: record.ip,
        source: "ITERATIVE_ROOT_TLD_AUTH",
        rtts: 3, // Conceptual Root + TLD + Authoritative hops when cold
      };
    }
  }

  const dns = new DnsResolver({ "app.example.com": { ip: "104.21.44.10", ttl: 60 } });
  console.log("t=0s :", dns.resolve("app.example.com", 0));
  console.log("t=20s:", dns.resolve("app.example.com", 20));
  console.log("t=70s:", dns.resolve("app.example.com", 70));
}

// ============================================================================
// CONCEPT 2: TCP 3-Way Handshake & TCP Slow Start (~14 KB Rule)
// ============================================================================
// TCP provides reliable, ordered, error-checked byte delivery over unreliable
// IP packets. Opening a TCP connection requires a **3-Way Handshake** (1 RTT
// before HTTP/TLS application data leaves the client):
//
//   Client                                        Server
//      |                                            |
//      |--- 1. SYN (seq = x) ---------------------->|
//      |<-- 2. SYN-ACK (seq = y, ack = x + 1) ------|
//      |--- 3. ACK (ack = y + 1) ------------------>| (1 RTT elapsed!)
//      |       (+ TLS ClientHello often piggybacked)|
//
// Why TCP Slow Start Matters for Web Performance:
//   A fresh TCP connection does NOT know how congested the path is. So the
//   server starts with a conservative initial **Congestion Window (`cwnd`)**
//   of **10 MSS segments (~14.6 KB)**!
//     - RTT 1: Server sends up to ~14 KB -> waits for client `ACK`.
//     - RTT 2: `cwnd` doubles -> ~28 KB.
//     - RTT 3: `cwnd` doubles -> ~56 KB.
//   Takeaway: If your critical `index.html` + inline critical CSS fits inside
//   the **first ~14 KB** (gzip/brotli compressed), the browser can start
//   rendering in ONE roundtrip! A 100 KB HTML document costs multiple extra RTTs.

console.log("\n=== CONCEPT 2: TCP Slow Start Roundtrip Calculator ===");
{
  function estimateTcpSlowStartRtts(payloadKB, initialCwndKB = 14) {
    let sentKB = 0;
    let cwndKB = initialCwndKB;
    let rtts = 0;
    while (sentKB < payloadKB) {
      rtts++;
      sentKB += cwndKB;
      cwndKB *= 2;
    }
    return { payloadKB, rttsToDeliverBody: rtts };
  }

  console.table([
    estimateTcpSlowStartRtts(12),
    estimateTcpSlowStartRtts(40),
    estimateTcpSlowStartRtts(150),
  ]);
}

// ============================================================================
// CONCEPT 3: TLS 1.2 vs TLS 1.3 Handshake (Asymmetric -> Symmetric Keys)
// ============================================================================
// Why does TLS use BOTH asymmetric and symmetric encryption?
//   - **Asymmetric crypto** (RSA / ECDSA / ECDHE) solves trust & key exchange
//     over an untrusted network, but is ~1000x slower computationally.
//   - **Symmetric crypto** (AES-GCM / ChaCha20-Poly1305) is hardware-accelerated
//     and blazing fast once both sides share the same session secret!
//
// Comparing Handshake RTTs (AFTER TCP 3-Way Handshake):
//
//   TLS 1.2 (2 Extra RTTs):
//     RTT 1: ClientHello -> ServerHello + Cert + ServerKeyExchange
//     RTT 2: ClientKeyExchange + ChangeCipherSpec -> ChangeCipherSpec + Finished
//     (Total cold TCP + TLS 1.2 = 3 RTTs before HTTP GET!)
//
//   TLS 1.3 (1 Extra RTT, or 0-RTT on session resumption):
//     RTT 1: ClientHello (INCLUDES ECDHE key_share!) -> ServerHello + Cert + Finished
//     (Client verifies cert, derives symmetric keys immediately, and sends
//      Client Finished + encrypted HTTP GET together!)
//     (Total cold TCP + TLS 1.3 = 2 RTTs; QUIC/HTTP3 combines transport + TLS
//      into just 1 RTT total!)

console.log("\n=== CONCEPT 3: Handshake RTT Comparison ===");
{
  const handshakeTable = [
    { stack: "HTTP/1.1 (cleartext)", tcpRtts: 1, tlsRtts: 0, totalBeforeHttpGet: 1 },
    { stack: "HTTPS + TLS 1.2", tcpRtts: 1, tlsRtts: 2, totalBeforeHttpGet: 3 },
    { stack: "HTTPS + TLS 1.3", tcpRtts: 1, tlsRtts: 1, totalBeforeHttpGet: 2 },
    { stack: "HTTPS + TLS 1.3 (Resumed/0-RTT)", tcpRtts: 1, tlsRtts: 0, totalBeforeHttpGet: 1 },
    { stack: "HTTP/3 (QUIC + TLS 1.3)", tcpRtts: 0, tlsRtts: 1, totalBeforeHttpGet: 1 },
  ];
  console.table(handshakeTable);
}

// ============================================================================
// CONCEPT 4: CDNs (Edge PoPs, Anycast Routing & Edge TLS Termination)
// ============================================================================
// Suppose your origin server is in Virginia (`us-east-1`, RTT = 140 ms from India).
// Even with TLS 1.3, a cold connection burns:
//   DNS (20ms) + TCP (140ms) + TLS 1.3 (140ms) + HTTP GET (140ms) = ~440 ms
//   BEFORE the browser gets byte #1!
//
// How a CDN (Cloudflare, CloudFront, Fastly) slashes this latency:
//   1. **Geographical Edge PoPs (Points of Presence)**:
//      Cacheable assets sit 10–15 ms away in Mumbai/Delhi instead of 140 ms away.
//   2. **Edge TCP/TLS Termination**:
//      Even for *uncached* dynamic API calls, terminating TCP + TLS 1.3 at a
//      15 ms Edge PoP drops handshake overhead from 280 ms -> 30 ms, while the
//      CDN forwards traffic over persistent, warm, optimized backbone tunnels
//      to your origin!
//   3. **Anycast BGP Routing**:
//      Every global CDN PoP announces the *exact same IP address* via BGP.
//      Internet routers automatically route the user to the topologically
//      nearest healthy PoP (and fail over automatically if a PoP goes down).

console.log("\n=== CONCEPT 4: Edge Termination Latency Savings ===");
{
  function compareDirectVsCdnEdge({ userToOriginRtt, userToEdgeRtt, edgeToOriginRtt }) {
    // Cold TLS 1.3: 2 handshake RTTs + 1 HTTP RTT = 3 RTTs directly to origin
    const directMs = 3 * userToOriginRtt;
    // CDN terminates TCP+TLS at edge (2 * edgeRtt), then uses warm persistent tunnel (1 * edgeRtt + 1 * edgeToOriginRtt)
    const cdnDynamicMissMs = 2 * userToEdgeRtt + userToEdgeRtt + edgeToOriginRtt;
    const cdnCacheHitMs = 3 * userToEdgeRtt;
    return { directMs, cdnDynamicMissMs, cdnCacheHitMs };
  }

  console.log(compareDirectVsCdnEdge({ userToOriginRtt: 140, userToEdgeRtt: 15, edgeToOriginRtt: 125 }));
}

// ============================================================================
// CONCEPT 5: Keep-Alive, HTTP/2 Coalescing & Resource Hints (`preconnect`)
// ============================================================================
// 1. **HTTP Keep-Alive (`Connection: keep-alive`)**:
//    Reuses an open TCP+TLS socket for subsequent requests (0 handshake RTTs).
// 2. **HTTP/2 Connection Coalescing**:
//    If `assets.site.com` and `api.site.com` resolve to the SAME IP address AND
//    share a wildcard/SAN TLS certificate (`*.site.com`), HTTP/2 reuses ONE
//    single TCP+TLS connection for both domains!
// 3. **Resource Hints in HTML `<head>`**:
//    - `<link rel="dns-prefetch" href="https://api.thirdparty.com">`:
//      Resolves DNS early (tiny cost, useful for less critical third parties).
//    - `<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>`:
//      Runs DNS + TCP + TLS *ahead of time* while HTML is still downloading!
//      (Don't overuse `preconnect` on >4–6 origins; each costs CPU/sockets.)

console.log("\n=== CONCEPT 5: Connection Coalescing Eligibility ===");
{
  function canCoalesceHttp2(connA, connB) {
    const sameIp = connA.ip === connB.ip;
    const certCoversBoth = connA.certDomains.includes(connB.host) || connA.certDomains.includes(`*.${connB.host.split(".").slice(1).join(".")}`);
    return { hostA: connA.host, hostB: connB.host, sameIp, certCoversBoth, coalesced: sameIp && certCoversBoth };
  }

  console.log(
    canCoalesceHttp2(
      { host: "static.app.com", ip: "104.21.1.5", certDomains: ["*.app.com"] },
      { host: "api.app.com", ip: "104.21.1.5", certDomains: ["*.app.com"] }
    )
  );
}

// ============================================================================
// CONCEPT 6: End-to-End TTFB Latency Breakdown
// ============================================================================
// When you inspect a request in DevTools Network -> Timing tab, total TTFB is:
//   TTFB = Queueing + DNS + TCP + TLS + Request Sent + Waiting (Server Think Time)
//
// Knowing which bar is tallest tells you the exact fix:
//   - Tall DNS/TCP/TLS bar -> Use CDN, `preconnect`, HTTP/3, or Keep-Alive.
//   - Tall "Waiting (TTFB)" -> Optimize backend DB queries, SSR, or CDN caching.
//   - Tall "Content Download" -> Enable Brotli (`br`), split bundles, optimize images.

console.log("\n=== CONCEPT 6: Cold vs Warm TTFB Breakdown ===");
{
  function estimateLatency({ rttMs, dnsMs = 20, protocol = "tls1.3", warmConnection = false, serverThinkMs = 15 }) {
    if (warmConnection) {
      return { protocol, warm: true, dnsMs: 0, handshakeMs: 0, ttfbMs: rttMs + serverThinkMs };
    }
    const rtts =
      protocol === "http" ? 1 :
      protocol === "tls1.2" ? 3 :
      protocol === "tls1.3" ? 2 :
      1; // http3-quic
    const handshakeMs = rtts * rttMs;
    return {
      protocol,
      warm: false,
      dnsMs,
      handshakeMs,
      ttfbMs: dnsMs + handshakeMs + rttMs + serverThinkMs,
    };
  }

  console.table([
    estimateLatency({ rttMs: 140, protocol: "tls1.2" }),
    estimateLatency({ rttMs: 140, protocol: "tls1.3" }),
    estimateLatency({ rttMs: 15, protocol: "tls1.3" }),
    estimateLatency({ rttMs: 15, protocol: "http3-quic" }),
    estimateLatency({ rttMs: 15, protocol: "tls1.3", warmConnection: true }),
  ]);
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Full navigation simulation tracing a browser from typing `https://shop.app`
// through DNS, TCP, TLS 1.3, CDN Edge cache, and Warm Keep-Alive asset fetches.

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  function simulatePageNavigation({ originRttMs, edgeRttMs, criticalHtmlKB }) {
    const steps = [];
    let elapsedMs = 0;

    // 1. Recursive DNS lookup
    elapsedMs += 20;
    steps.push({ phase: "1. DNS Resolution", addedMs: 20, totalMs: elapsedMs, detail: "Anycast CDN Edge IP" });

    // 2. TCP 3-way handshake to nearby CDN Edge
    elapsedMs += edgeRttMs;
    steps.push({ phase: "2. TCP SYN/SYN-ACK/ACK", addedMs: edgeRttMs, totalMs: elapsedMs, detail: "Connected to local Edge PoP" });

    // 3. TLS 1.3 handshake (1 RTT)
    elapsedMs += edgeRttMs;
    steps.push({ phase: "3. TLS 1.3 Handshake", addedMs: edgeRttMs, totalMs: elapsedMs, detail: "ECDHE + AES-GCM active" });

    // 4. First HTML request + TCP Slow Start delivery
    const slowStartRtts = criticalHtmlKB <= 14 ? 1 : 2;
    const htmlTransferMs = slowStartRtts * edgeRttMs;
    elapsedMs += htmlTransferMs;
    steps.push({ phase: "4. HTML GET + Slow Start", addedMs: htmlTransferMs, totalMs: elapsedMs, detail: `${criticalHtmlKB} KB delivered` });

    // 5. Warm Keep-Alive / HTTP/2 multiplexed JS fetch (0 handshake RTTs!)
    elapsedMs += edgeRttMs;
    steps.push({ phase: "5. Warm HTTP/2 Asset GET", addedMs: edgeRttMs, totalMs: elapsedMs, detail: "0 DNS/TCP/TLS overhead" });

    return steps;
  }

  console.table(simulatePageNavigation({ originRttMs: 140, edgeRttMs: 15, criticalHtmlKB: 12 }));
}

// Concept Summary Table:
//   +-------------------------+------------------------------------------------+
//   | Layer / Feature         | Key Takeaway                                   |
//   +-------------------------+------------------------------------------------+
//   | DNS Hierarchy           | Cache -> Recursive -> Root -> TLD -> Auth NS   |
//   | TCP Slow Start          | Initial `cwnd` ~14 KB; keep critical HTML small|
//   | TLS 1.2 vs TLS 1.3      | Cuts handshake from 2 RTTs down to 1 RTT       |
//   | CDN + Anycast           | Moves TCP/TLS + cached bytes next to the user  |
//   | Keep-Alive / Coalescing | Eliminates handshake RTTs on repeat requests   |
//   | `rel="preconnect"`      | Warms DNS + TCP + TLS before resource discovery|
//   +-------------------------+------------------------------------------------+

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. HTTP/1.1 vs HTTP/2 vs HTTP/3 (QUIC)  (See 3.13-http-https-methods-status-codes-headers.js)
//   2. CDN & Browser Caching (`s-maxage`)   (See 3.09-caching-and-browser-caching.js)
//   3. Critical Rendering Path (~14KB HTML) (See 3.02-critical-rendering-path.js)
//   4. Reading Waterfall Bars in DevTools   (See 3.15-browser-devtools-skills.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Answers Before Checking!)
// ============================================================================
// Q1: How many RTTs does a cold HTTPS connection using TCP + TLS 1.3 need
//     before the HTTP GET request is sent?
//     -> 2 RTTs (1 RTT for TCP SYN/SYN-ACK + 1 RTT for TLS 1.3 ClientHello/ServerHello).
//
// Q2: Why do performance guides recommend keeping critical above-the-fold HTML
//     under ~14 KB (compressed)?
//     -> TCP Slow Start initializes `cwnd` to ~10 MSS (~14.6 KB), so <=14 KB
//        arrives in 1 RTT without pausing for extra ACKs.
//
// Q3: How does TLS achieve both trust and high encryption speed?
//     -> Asymmetric cryptography verifies the certificate and negotiates a
//        shared secret during the handshake, then fast symmetric encryption
//        (AES-GCM/ChaCha20) protects all bulk application data.
//
// Q4: What does Anycast routing do for a CDN?
//     -> Multiple global Edge PoPs advertise the same IP via BGP so network
//        routers automatically send users to the nearest healthy PoP.
//
// Q5: When should you prefer `<link rel="preconnect">` over `dns-prefetch`?
//     -> For critical early third-party origins (e.g., font/CDN host) where
//        warming TCP+TLS upfront saves 2–3 RTTs before CSS/JS discovers them.
//
// Q6 (Coding): Write a small helper `selectResourceHint({ isCritical, sameHost, thirdPartyOrigin })`
//     that returns `"none"`, `"preconnect"`, or `"dns-prefetch"`.

console.log("\n=== SECTION 9: Quiz Verification (Resource Hint Selector) ===");
{
  function selectResourceHint({ isCritical, sameOrigin, thirdPartyOrigin }) {
    if (sameOrigin || !thirdPartyOrigin) return "none (already connected)";
    return isCritical ? "preconnect" : "dns-prefetch";
  }

  console.log("Same origin HTML :", selectResourceHint({ isCritical: true, sameOrigin: true, thirdPartyOrigin: "https://app.com" }));
  console.log("Critical Font CDN:", selectResourceHint({ isCritical: true, sameOrigin: false, thirdPartyOrigin: "https://fonts.gstatic.com" }));
  console.log("Late Analytics   :", selectResourceHint({ isCritical: false, sameOrigin: false, thirdPartyOrigin: "https://analytics.example.com" }));
}
