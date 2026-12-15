/**
 * @fileoverview 3.14 DNS, TCP and TLS Handshake, CDN
 * @topic 3.14 DNS, TCP and TLS Handshake, CDN
 * @summary Explains hierarchical DNS resolution, TCP 3-way handshake and Slow
 *          Start, TLS 1.2 vs TLS 1.3 handshakes, CDNs (Anycast, Edge PoPs),
 *          and latency optimization via preconnect & connection reuse.
 */

"use strict";

/* ============================================================================
 * Q1. Walk through DNS Resolution from browser to Authoritative Nameserver.
 * ============================================================================
 * Answer:
 * 1. Browser DNS Cache (`chrome://net-internals/#dns`).
 * 2. OS Hosts file (`/etc/hosts`) & OS DNS Stub Resolver cache.
 * 3. Recursive DNS Resolver (ISP, `1.1.1.1`, `8.8.8.8`):
 *    If uncached, performs iterative queries:
 *    - Root Nameserver (`.`) -> points to `.com` TLD nameserver.
 *    - TLD Nameserver (`.com`) -> points to `example.com` Authoritative NS.
 *    - Authoritative Nameserver -> returns A (IPv4) / AAAA (IPv6) / CNAME
 *      record along with a TTL (Time To Live).
 */

/* ============================================================================
 * Q2. Explain the TCP 3-Way Handshake and TCP Slow Start.
 * ============================================================================
 * Answer:
 * TCP 3-Way Handshake (costs 1 RTT before HTTP/TLS data flows):
 * 1. Client -> Server: `SYN` (initial sequence number `seq=x`)
 * 2. Server -> Client: `SYN-ACK` (`seq=y, ack=x+1`)
 * 3. Client -> Server: `ACK` (`ack=y+1`) — in practice, Client often piggybacks
 *    the TLS `ClientHello` right with/after this `ACK`.
 *
 * TCP Slow Start:
 * New TCP connections start with a conservative Congestion Window (`cwnd` =
 * typically 10 MSS segments ≈ 14 KB) and double each RTT until packet loss or
 * bandwidth limit. That's why keeping critical above-the-fold HTML+CSS within
 * the first ~14 KB allows first-roundtrip rendering!
 */

/* ============================================================================
 * Q3. Compare TLS 1.2 vs TLS 1.3 Handshakes (and asymmetric vs symmetric keys).
 * ============================================================================
 * Answer:
 * TLS uses Asymmetric Cryptography ONLY during the handshake (identity + key
 * agreement), then switches to fast Symmetric Encryption (AES-GCM / ChaCha20)
 * for all application data:
 *
 * - TLS 1.2 (2 RTTs after TCP):
 *   1. `ClientHello` -> `ServerHello` + Certificate + `ServerKeyExchange`
 *   2. Client verifies cert against trusted CA store, sends `ClientKeyExchange` +
 *      `ChangeCipherSpec` -> Server replies `ChangeCipherSpec` + `Finished`.
 * - TLS 1.3 (1 RTT, or 0-RTT on session resumption):
 *   Client sends `ClientHello` WITH key-share guesses in flight 1; Server
 *   replies with `ServerHello` + Certificate + `Finished` in 1 RTT, and
 *   client immediately starts sending encrypted HTTP data!
 */

/* ============================================================================
 * Q4. How does a CDN (Content Delivery Network) reduce latency and origin load?
 * ============================================================================
 * Answer:
 * 1. Geographical Proximity (Edge PoPs): Static assets & cached API responses are
 *    served from a Point of Presence near the user, slashing RTT from e.g. 120ms
 *    (cross-ocean origin) down to 10–15ms.
 * 2. TCP + TLS Termination at the Edge: Because TCP/TLS handshakes require
 *    roundtrips, terminating them at the nearby Edge PoP cuts handshake latency
 *    dramatically, while the CDN maintains warm persistent connections to origin.
 * 3. Anycast Routing: Multiple global PoPs advertise the same IP via BGP;
 *    routers automatically send the user to the topologically closest healthy PoP.
 * 4. DDoS mitigation, image/Brotli optimization, and Edge Compute.
 */

/* ============================================================================
 * Q5. How do Keep-Alive, Connection Coalescing, and `<link rel="preconnect">` help?
 * ============================================================================
 * Answer:
 * - HTTP Keep-Alive: Reuses an existing TCP+TLS socket across requests (0
 *   handshake RTTs for subsequent requests!).
 * - HTTP/2 Connection Coalescing: If `cdn1.site.com` and `cdn2.site.com` resolve
 *   to the same IP and share a wildcard/SAN TLS certificate, HTTP/2 reuses ONE
 *   connection for both hostnames!
 * - `<link rel="preconnect" href="https://fonts.gstatic.com">`: Performs DNS +
 *   TCP + TLS eagerly before CSS/JS even discovers the resource URL.
 */

// ============================================================================
// Runnable Simulation: Connection RTT & First-Byte Latency Estimator
// ============================================================================

function estimateColdVsWarmLatency({
  rttMs,
  dnsMs = 20,
  protocol = "tls1.3", // "http" | "tls1.2" | "tls1.3" | "http3-quic"
  warmConnection = false,
}) {
  if (warmConnection) {
    return {
      protocol,
      warmConnection,
      dnsMs: 0,
      handshakeMs: 0,
      ttfbMs: rttMs, // 1 RTT for HTTP request + response
    };
  }

  let handshakeRtts = 0;
  if (protocol === "http") handshakeRtts = 1; // TCP SYN/SYN-ACK
  else if (protocol === "tls1.2") handshakeRtts = 3; // 1 TCP + 2 TLS
  else if (protocol === "tls1.3") handshakeRtts = 2; // 1 TCP + 1 TLS
  else if (protocol === "http3-quic") handshakeRtts = 1; // Combined QUIC+TLS 1.3 1-RTT

  const handshakeMs = handshakeRtts * rttMs;
  const ttfbMs = dnsMs + handshakeMs + rttMs; // +1 RTT for actual HTTP GET
  return { protocol, warmConnection, dnsMs, handshakeMs, ttfbMs };
}

function runDemo() {
  console.log("=== 3.14 DNS, TCP, TLS & CDN Latency Demo ===");

  const originRtt = 140; // e.g., user in India hitting US-East origin
  const cdnEdgeRtt = 15; // user hitting nearby CDN Edge PoP

  const comparison = [
    estimateColdVsWarmLatency({ rttMs: originRtt, protocol: "tls1.2" }),
    estimateColdVsWarmLatency({ rttMs: originRtt, protocol: "tls1.3" }),
    estimateColdVsWarmLatency({ rttMs: originRtt, protocol: "http3-quic" }),
    estimateColdVsWarmLatency({ rttMs: cdnEdgeRtt, protocol: "tls1.3" }),
    estimateColdVsWarmLatency({ rttMs: cdnEdgeRtt, protocol: "http3-quic" }),
    estimateColdVsWarmLatency({
      rttMs: cdnEdgeRtt,
      protocol: "tls1.3",
      warmConnection: true,
    }),
  ];

  console.log("Cold vs Warm TTFB (Origin RTT=140ms vs CDN Edge RTT=15ms):");
  console.table(comparison);
}

runDemo();
