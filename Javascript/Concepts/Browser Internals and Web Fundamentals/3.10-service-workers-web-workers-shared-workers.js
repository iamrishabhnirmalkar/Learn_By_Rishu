/**
 * ============================================================================
 * 3.10 Service Workers, Web Workers & Shared Workers — Complete Deep Explanation
 * ============================================================================
 *
 * JavaScript runs page UI code on a single Main Thread. Heavy CPU work freezes
 * scrolling and clicks, and normal tabs cannot intercept network requests
 * offline. Browser Workers solve both problems using isolated OS threads and
 * background worker contexts.
 *
 * We will break this topic into 6 core concepts:
 *   1. Main Thread Blocking & Why Workers Exist (Isolation, No DOM Access)
 *   2. Dedicated Web Workers vs Shared Workers vs Service Workers
 *   3. Service Worker Lifecycle (`install`, `waiting`, `activate`, `skipWaiting`)
 *   4. Service Worker Caching Strategies (Cache-First, Network-First, SWR)
 *   5. Cross-Thread Messaging: Structured Clone vs Transferables vs `SharedArrayBuffer`
 *   6. Overhead & Pitfalls (When Workers Make Code Slower)
 *
 * Followed by:
 *   7. Putting Everything Together (Worker Pipeline & SW Fetch Simulation + Table)
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 3.10-service-workers-web-workers-shared-workers.js
 */

"use strict";

// ============================================================================
// CONCEPT 1: Why Workers Exist & Thread Isolation Rules
// ============================================================================
// On the Browser Main Thread, JS shares time with HTML parsing, CSS layout,
// paint, and user input events. Any synchronous JS task > 50 ms is a "Long
// Task" that causes dropped frames (16.67 ms budget at 60 FPS) and janky UI.
//
// How Workers run under the hood:
//   Main Thread (UI + DOM)                 Worker Thread (Separate V8 Isolate)
//   +------------------------+             +---------------------------------+
//   | Call Stack, Event Loop | postMessage | Separate Heap, Stack & Event    |
//   | Access to `document`   | ==========> | Loop. NO `window` or `document`!|
//   | & `window`             | <========== | Has `fetch`, `IndexedDB`, `self`|
//   +------------------------+             +---------------------------------+
//
// Why Workers CANNOT access the DOM:
//   If two threads mutated the DOM tree simultaneously, browsers would need
//   expensive mutex locks on every DOM property and could suffer race
//   conditions/deadlocks. Instead, browsers enforce **shared-nothing message
//   passing** (`postMessage`), keeping DOM mutations strictly single-threaded.

console.log("=== CONCEPT 1: Thread Budget & Guarded Browser Detection ===");
{
  const hasWorkerApi = typeof Worker !== "undefined";
  const hasSharedWorkerApi = typeof SharedWorker !== "undefined";
  const hasServiceWorkerApi = typeof navigator !== "undefined" && "serviceWorker" in navigator;

  console.log("Dedicated Worker API available?", hasWorkerApi);
  console.log("SharedWorker API available?    ", hasSharedWorkerApi);
  console.log("ServiceWorker API available?   ", hasServiceWorkerApi);
}

// ============================================================================
// CONCEPT 2: Dedicated Web Workers vs Shared Workers vs Service Workers
// ============================================================================
// Although all three run off the Main Thread with `self` as global scope, their
// lifetimes, scopes, and use cases are completely different:
//
//   +-----------------+-------------------+-------------------+---------------------+
//   | Feature         | Dedicated Worker  | Shared Worker     | Service Worker      |
//   +-----------------+-------------------+-------------------+---------------------+
//   | Registration    | `new Worker(url)` | `new SharedWorker`| `navigator.service  |
//   |                 |                   |  (url)`           |  Worker.register()` |
//   | Scope           | Single tab/page   | All tabs/iframes  | Entire origin scope |
//   |                 |                   | of SAME origin    | (even closed tabs!) |
//   | Lifetime        | Dies on tab close | Dies when LAST    | Event-driven; woken |
//   |                 |                   | connected tab dies| on fetch/push/sync  |
//   | Communication   | `worker.postMsg`  | `port.postMessage`| `client.postMessage`|
//   | Network Proxy?  | No                | No                | YES (`fetch` event) |
//   | HTTPS Required? | No (same-origin)  | No (same-origin)  | YES (or localhost)  |
//   | Primary Use     | CPU work: image,  | Single shared WS  | Offline support,    |
//   |                 | crypto, WASM, CSV | or cross-tab lock | caching, Push API   |
//   +-----------------+-------------------+-------------------+---------------------+
//
// Key Interview Nuance:
//   Service Workers do NOT stay alive forever — the browser aggressively
//   terminates idle Service Workers after ~30 seconds to save RAM/battery and
//   restarts them on the next `fetch` or `push` event. Never store durable
//   state in global variables inside `sw.js`; persist state in `IndexedDB` or
//   `CacheStorage`.

console.log("\n=== CONCEPT 2: Choosing the Right Worker Type ===");
{
  function recommendWorker(requirement) {
    if (requirement.needsOfflineProxy || requirement.needsPushNotifications) {
      return "Service Worker";
    }
    if (requirement.sharedAcrossTabs) {
      return "Shared Worker";
    }
    if (requirement.heavyCpuTask) {
      return "Dedicated Web Worker";
    }
    return "Main Thread (task is lightweight)";
  }

  console.table([
    { task: "Parse 50MB CSV on single page", choice: recommendWorker({ heavyCpuTask: true }) },
    { task: "Share 1 WebSocket across 5 tabs", choice: recommendWorker({ sharedAcrossTabs: true }) },
    { task: "Offline app shell + push alerts", choice: recommendWorker({ needsOfflineProxy: true }) },
  ]);
}

// ============================================================================
// CONCEPT 3: Service Worker Lifecycle (`install`, `waiting`, `activate`)
// ============================================================================
// Why doesn't uploading a new `sw.js` take over open tabs immediately?
// Imagine Tab A is running App v1 HTML/JS while a new SW v2 tries to hijack its
// `fetch` requests and delete v1's precache — the tab could crash mid-session!
//
// Service Worker State Machine:
//
//   register('/sw.js')
//          |
//          v
//     [installing] ---> event.waitUntil(precache v2 assets)
//          |
//          +--- (SW v1 still controls open tabs?) --- YES ---> [waiting]
//          |                                                       |
//         NO (or `self.skipWaiting()` called)                      | (all v1 tabs close)
//          |<------------------------------------------------------+
//          v
//     [activating] ---> event.waitUntil(delete old v1 caches + `clients.claim()`)
//          |
//          v
//     [activated]  ---> Handles `fetch`, `push`, `sync` events
//
// Critical Reload Gotcha:
//   Clicking normal Reload (F5) does NOT activate a `waiting` Service Worker!
//   Why? Because the new page navigation overlaps briefly with the outgoing
//   page, so v1 still has an active client = 1. You must close all tabs, click
//   "Update on reload" in DevTools, Shift+Reload, or prompt the user to click
//   an "Update Available" button that messages `sw.postMessage({ type: 'SKIP_WAITING' })`.

console.log("\n=== CONCEPT 3: Service Worker Lifecycle State Machine ===");
{
  class ServiceWorkerLifecycleSim {
    constructor() {
      this.activeVersion = null;
      this.waitingVersion = null;
      this.openTabs = 0;
    }
    deploy(version, { skipWaiting = false } = {}) {
      if (!this.activeVersion) {
        this.activeVersion = version;
        return `v${version}: installed -> activated immediately (first install)`;
      }
      if (this.openTabs > 0 && !skipWaiting) {
        this.waitingVersion = version;
        return `v${version}: installed -> WAITING (${this.openTabs} tab still on v${this.activeVersion})`;
      }
      this.activeVersion = version;
      this.waitingVersion = null;
      return `v${version}: installed -> activated immediately (skipWaiting=${skipWaiting})`;
    }
    closeAllTabs() {
      this.openTabs = 0;
      if (this.waitingVersion) {
        this.activeVersion = this.waitingVersion;
        this.waitingVersion = null;
        return `All tabs closed -> waiting SW promoted to active v${this.activeVersion}`;
      }
      return "All tabs closed";
    }
  }

  const sw = new ServiceWorkerLifecycleSim();
  sw.openTabs = 2;
  console.log(sw.deploy(1));
  console.log(sw.deploy(2, { skipWaiting: false }));
  console.log(sw.closeAllTabs());
}

// ============================================================================
// CONCEPT 4: Service Worker Caching Strategies
// ============================================================================
// Inside `self.addEventListener("fetch", (event) => ...)`, a Service Worker
// calls `event.respondWith(...)` with one of 5 canonical strategies:
//
//   1. Cache First (Cache Falling Back to Network):
//      CacheStorage hit? Return immediately. Miss? Fetch, cache, return.
//      Best for: Versioned static bundles, fonts, icons.
//
//   2. Network First (Network Falling Back to Cache):
//      Try network; if 200 OK, update cache and return. If offline/timeout,
//      fall back to CacheStorage.
//      Best for: HTML documents, articles, user API feeds needing fresh data.
//
//   3. Stale-While-Revalidate (SWR):
//      Return cached response immediately (fast!) AND fire a background
//      `fetch()` to refresh CacheStorage for the *next* request.
//      Best for: Avatars, secondary JSON configs, catalog previews.
//
//   4. Cache Only:
//      Only serves precached app shell assets installed during `install`.
//
//   5. Network Only:
//      Never intercepts cache; required for non-idempotent `POST` payments/auth.

console.log("\n=== CONCEPT 4: Service Worker Caching Strategy Simulator ===");
{
  async function swFetch(strategy, url, cacheStore, networkFetch) {
    if (strategy === "cache-first") {
      if (cacheStore.has(url)) return { source: "SW_CACHE", data: cacheStore.get(url) };
      const fresh = await networkFetch(url);
      cacheStore.set(url, fresh);
      return { source: "NETWORK_AND_CACHED", data: fresh };
    }
    if (strategy === "network-first") {
      try {
        const fresh = await networkFetch(url);
        cacheStore.set(url, fresh);
        return { source: "NETWORK", data: fresh };
      } catch {
        if (cacheStore.has(url)) return { source: "SW_CACHE_FALLBACK", data: cacheStore.get(url) };
        throw new Error("Offline and not cached");
      }
    }
    if (strategy === "stale-while-revalidate") {
      const cached = cacheStore.get(url);
      const bgUpdate = networkFetch(url)
        .then((fresh) => {
          cacheStore.set(url, fresh);
          return fresh;
        })
        .catch(() => null);
      if (cached) return { source: "SW_CACHE_IMMEDIATE", data: cached, bgUpdate };
      return { source: "NETWORK_NO_CACHE", data: await bgUpdate };
    }
    throw new Error(`Unknown strategy: ${strategy}`);
  }

  // Verify synchronously via IIFE promise chain inside Putting Everything Together
  console.log("Strategy helper ready:", typeof swFetch === "function");
}

// ============================================================================
// CONCEPT 5: Messaging — Structured Clone vs Transferables vs SharedArrayBuffer
// ============================================================================
// How does data cross the thread boundary?
//
//   1. Structured Clone (default `worker.postMessage(payload)`):
//      - Deep-copies data into the receiver's V8 heap.
//      - Supports: Objects, Arrays, Map, Set, Date, RegExp, ArrayBuffer, circular
//        references.
//      - Fails with `DataCloneError` on: Functions, DOM Nodes, Error prototypes
//        (partially), Symbols.
//      - Cost: O(N) CPU + doubles peak memory for large payloads!
//
//   2. Transferable Objects (`worker.postMessage(buffer, [buffer])`):
//      - Zero-copy pointer handoff in O(1)!
//      - Supported types: `ArrayBuffer`, `MessagePort`, `ImageBitmap`, `ReadableStream`.
//      - Ownership moves to receiver; on the sender thread, the original
//        `ArrayBuffer` becomes **detached / neutered** (`byteLength === 0`).
//
//   3. `SharedArrayBuffer` + `Atomics`:
//      - True shared memory visible to both threads simultaneously (0 copy).
//      - Requires `Atomics.add` / `Atomics.wait` to avoid data races.
//      - Disabled unless server sends Cross-Origin Isolation headers:
//          `Cross-Origin-Opener-Policy: same-origin`
//          `Cross-Origin-Embedder-Policy: require-corp`
//        (mitigation against Spectre timing side-channel attacks).

console.log("\n=== CONCEPT 5: Structured Clone vs Transferable Simulation ===");
{
  const senderBuffer = new ArrayBuffer(1024 * 64); // 64 KB
  new Uint8Array(senderBuffer)[0] = 42;

  // Structured clone duplicates memory (both sender and receiver hold 64 KB)
  const clonedBuffer = senderBuffer.slice(0);

  // Transferable ownership handoff (simulated via Node-native MessageChannel!)
  const { MessageChannel, receiveMessageOnPort } = require("worker_threads");
  const { port1, port2 } = new MessageChannel();

  const transferableBuffer = new ArrayBuffer(1024);
  new Uint8Array(transferableBuffer)[0] = 99;
  const beforeLen = transferableBuffer.byteLength;

  // Passing [transferableBuffer] transfers ownership instead of copying!
  port1.postMessage(transferableBuffer, [transferableBuffer]);
  const afterLen = transferableBuffer.byteLength;
  const msg = receiveMessageOnPort(port2);

  console.log("Structured Clone copy len :", clonedBuffer.byteLength);
  console.log("Transferable sender before:", beforeLen, "-> after transfer (neutered):", afterLen);
  console.log("Transferable receiver len :", msg.message.byteLength, "byte[0]=", new Uint8Array(msg.message)[0]);
  port1.close();
  port2.close();
}

// ============================================================================
// CONCEPT 6: Worker Overhead & Common Pitfalls
// ============================================================================
// When can a Web Worker actually make your app SLOWER?
//   1. Micro-tasks with huge payloads:
//      Suppose sorting 500 objects takes 0.4 ms, but Structured Cloning a 10 MB
//      tree across threads takes 18 ms each way -> 36 ms wasted!
//   2. Spawning a new `new Worker()` per task:
//      Booting a V8 worker isolate + fetching `worker.js` takes ~30–80 ms.
//      Fix: Keep a small reusable **Worker Pool** (`navigator.hardwareConcurrency`).
//   3. No backpressure / queueing:
//      Firing 1,000 `postMessage` calls during mousemove saturates serialization.
//      Fix: Coalesce or throttle work, and use Transferables (`ArrayBuffer`).

console.log("\n=== CONCEPT 6: Serialization Overhead Tradeoff ===");
{
  function shouldUseWorker({ computeMs, cloneRoundtripMs }) {
    const netSavingsMs = computeMs - cloneRoundtripMs;
    return {
      computeMs,
      cloneRoundtripMs,
      useWorker: netSavingsMs > 0,
      verdict: netSavingsMs > 0 ? `Saves ~${netSavingsMs}ms on Main Thread` : `Slower by ${Math.abs(netSavingsMs)}ms (use Transferable or Main Thread)`,
    };
  }
  console.table([
    shouldUseWorker({ computeMs: 2, cloneRoundtripMs: 18 }),
    shouldUseWorker({ computeMs: 120, cloneRoundtripMs: 18 }),
    shouldUseWorker({ computeMs: 120, cloneRoundtripMs: 0.2 }), // With Transferable!
  ]);
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Combines:
//   - Guarded browser Service Worker registration
//   - Service Worker `stale-while-revalidate` and `network-first` execution
//   - Concept summary table

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  function registerServiceWorkerSafely(swPath = "/sw.js") {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
      return `Guarded (Node.js): skipped navigator.serviceWorker.register("${swPath}")`;
    }
    return navigator.serviceWorker.register(swPath);
  }

  async function runTogether() {
    const cache = new Map([["/api/profile", { name: "Rishu (cached)", v: 1 }]]);
    let online = true;
    const mockNetwork = async (url) => {
      if (!online) throw new Error("Network offline");
      return { name: "Rishu (fresh)", url, v: 2 };
    };

    const swr = async (url) => {
      const cached = cache.get(url);
      const refresh = mockNetwork(url).then((fresh) => {
        cache.set(url, fresh);
        return fresh;
      });
      if (cached) return { source: "SW_CACHE_IMMEDIATE", data: cached, refresh };
      return { source: "NETWORK", data: await refresh };
    };

    const first = await swr("/api/profile");
    console.log("1. SWR immediate return:", first.source, first.data);
    await first.refresh;
    console.log("2. Cache after background refresh:", cache.get("/api/profile"));

    online = false;
    try {
      await mockNetwork("/api/profile");
    } catch {
      console.log("3. Offline fallback served from SW cache:", cache.get("/api/profile"));
    }

    console.log("4. Safe registration guard:", registerServiceWorkerSafely("/sw.js"));
  }

  class SimpleWorkerPool {
    constructor(concurrency, handler) {
      this.concurrency = concurrency;
      this.handler = handler;
      this.active = 0;
      this.queue = [];
    }
    run(payload) {
      return new Promise((resolve, reject) => {
        const exec = async () => {
          this.active++;
          try {
            resolve(await this.handler(payload));
          } catch (err) {
            reject(err);
          } finally {
            this.active--;
            if (this.queue.length > 0) this.queue.shift()();
          }
        };
        if (this.active < this.concurrency) exec();
        else this.queue.push(exec);
      });
    }
  }

  runTogether().then(async () => {
    console.log("\n=== SECTION 9: Quiz Verification (Bounded Worker Queue) ===");
    const pool = new SimpleWorkerPool(2, async (x) => x * 10);
    const res = await Promise.all([1, 2, 3, 4].map((n) => pool.run(n)));
    console.log("Q6 WorkerPool results:", res);
  });
}

// Concept Summary Table:
//   +------------------------+------------------------------------------------+
//   | Concept                | Key Takeaway                                   |
//   +------------------------+------------------------------------------------+
//   | Dedicated Web Worker   | Per-tab off-thread CPU compute (no DOM access) |
//   | Shared Worker          | Shared across same-origin tabs via MessagePort |
//   | Service Worker         | Programmable HTTPS network proxy + offline API |
//   | SW Waiting State       | Prevents breaking open tabs on live SW updates |
//   | Transferables          | Zero-copy O(1) ArrayBuffer ownership transfer  |
//   | SharedArrayBuffer      | Shared memory (requires COOP + COEP headers)   |
//   +------------------------+------------------------------------------------+

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Browser Caching & HTTP Headers      (See 3.09-caching-and-browser-caching.js)
//   2. Browser Architecture & Threads      (See 3.01-how-the-browser-works-architecture.js)
//   3. Event Loop, Microtasks & Macrotasks (See JavaScript Asynchronous Programming/)
//   4. IndexedDB & Storage Partitioning    (See 3.08-browser-storage.js)
//   5. DevTools Performance & Application  (See 3.15-browser-devtools-skills.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Answers Before Checking!)
// ============================================================================
// Q1: Why can't a Web Worker directly call `document.getElementById()`?
//     -> To prevent multi-threaded DOM data races and locking overhead; workers
//        run in isolated heaps and communicate via `postMessage`.
//
// Q2: Why does refreshing (F5) a page NOT activate a newly installed Service
//     Worker in the `waiting` state?
//     -> Because during a reload, the old tab stays alive until the new response
//        commits, so the old SW still has an active client. Close all tabs or
//        trigger `self.skipWaiting()`.
//
// Q3: What happens to an `ArrayBuffer` on the sender thread after passing it in
//     the transfer list: `worker.postMessage(buf, [buf])`?
//     -> Ownership transfers zero-copy to the worker and `buf.byteLength`
//        becomes `0` (neutered/detached) on the sender.
//
// Q4: What security headers are required to enable `SharedArrayBuffer`?
//     -> `Cross-Origin-Opener-Policy: same-origin` and
//        `Cross-Origin-Embedder-Policy: require-corp` (Cross-Origin Isolation).
//
// Q5: Which Service Worker caching strategy is best for a user's avatar vs
//     a bank transfer `POST` request?
//     -> Avatar: `stale-while-revalidate`; Bank `POST`: `network-only`.
//
// Q6 (Coding): Write a `WorkerPool` task dispatcher stub that limits concurrent
//     jobs to `concurrency` and queues excess tasks cleanly (verified above in
//     the async runner so Section 7 & Section 9 outputs stay ordered!).
