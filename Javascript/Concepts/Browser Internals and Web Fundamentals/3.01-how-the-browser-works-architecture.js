/**
 * ============================================================================
 * 3.1 How the Browser Works (Architecture) — Complete Deep Explanation
 * ============================================================================
 *
 * A web browser is not a simple HTML viewer — it is a mini operating system
 * that runs untrusted third-party code over the network while protecting your
 * hardware, sessions, and other tabs.
 *
 * We will break this topic into 6 core concepts:
 *   1. Why Modern Browsers Are Multi-Process (Single-Process vs Multi-Process)
 *   2. The Core Browser Processes & IPC Communication
 *   3. Site Isolation & Out-of-Process Iframes (OOPIF)
 *   4. Inside the Renderer Process: Threads & Responsibilities
 *   5. Engine Layers: Browser UI, Browser Engine, Rendering Engine & JS Engine
 *   6. End-to-End Navigation Lifecycle (Typing a URL to Pixels on Screen)
 *
 * Followed by:
 *   7. Putting Everything Together (Multi-Process Navigation & Crash Simulator)
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 3.01-how-the-browser-works-architecture.js
 */

"use strict";

// ============================================================================
// CONCEPT 1: Single-Process vs Multi-Process Browser Architecture
// ============================================================================
// Early browsers (like early Internet Explorer / Netscape) ran EVERYTHING
// inside a single OS process: UI, networking, HTML/CSS parsing, JavaScript,
// rendering, and plugins shared one memory address space.
//
// Why single-process browsers failed:
//   1. Reliability (Blast Radius): If one tab hit a bug or infinite memory leak,
//      the entire browser crashed and closed all your other tabs.
//   2. Security: All tabs lived in the same virtual address space. A memory
//      corruption bug in one malicious tab could read passwords or session
//      tokens from another tab (e.g., your bank tab).
//   3. Responsiveness: One busy tab could starve the browser's own back button,
//      address bar, and tab switcher.
//
// Modern Multi-Process Model (Chromium, Firefox Fission, Safari WebKit2):
//   - Splits responsibilities across isolated OS processes.
//   - Processes communicate via IPC (Inter-Process Communication) channels.
//   - Trade-off: Higher baseline RAM (~30-60MB+ per Chromium Renderer Process),
//     mitigated by process limits (reusing processes for same-site tabs) and
//     background tab throttling (clamping timers >= 1000ms, pausing rAF).
//
// Common Misconception:
//   "Every browser tab always gets its own OS process."
//   -> FALSE! Multiple tabs to the *same site* can share a Renderer Process
//      (especially when opened via `window.open` or when process limits are
//      reached), while a single tab with cross-origin `<iframe>`s can span
//      MULTIPLE Renderer Processes!

console.log("=== CONCEPT 1: Single-Process vs Multi-Process Blast Radius ===");
{
  function simulateSingleProcessCrash(tabs, crashingTab) {
    // In one shared OS process, crashing one tab brings down the whole browser.
    return tabs.map((tab) => ({
      tab,
      status: "CRASHED (Whole Browser Down)",
      cause: crashingTab,
    }));
  }

  function simulateMultiProcessCrash(tabs, crashingOrigin) {
    // Only tabs bound to the crashed renderer process show "Aw, Snap!"
    return tabs.map((tab) => ({
      tab: tab.name,
      origin: tab.origin,
      status: tab.origin === crashingOrigin ? "AW_SNAP" : "ALIVE",
    }));
  }

  const tabs = [
    { name: "Bank Tab", origin: "https://bank.example" },
    { name: "Docs Tab", origin: "https://docs.example" },
    { name: "Buggy Game Tab", origin: "https://game.example" },
  ];

  console.log("Single-process crash:", simulateSingleProcessCrash(tabs.map((t) => t.name), "Buggy Game Tab"));
  console.log("Multi-process crash:", simulateMultiProcessCrash(tabs, "https://game.example"));
}

// ============================================================================
// CONCEPT 2: The Core Browser Processes & IPC
// ============================================================================
// Think of a modern browser like a high-security corporate campus:
//
//   +-----------------------------------------------------------------------+
//   |                        BROWSER PROCESS (Coordinator)                  |
//   |  - UI Thread (address bar, tabs, bookmarks, back/forward)             |
//   |  - Spawns & monitors all other processes                              |
//   +---------+------------------------+------------------------+-----------+
//             | IPC                    | IPC                    | IPC
//             v                        v                        v
//   +-------------------+   +--------------------+   +----------------------+
//   |  NETWORK PROCESS  |   |  RENDERER PROCESS  |   |     GPU PROCESS      |
//   |  - DNS / TCP / TLS|   |  (OS Sandboxed!)   |   |  - Composites layers |
//   |  - HTTP, Cache    |   |  - HTML/CSS/DOM    |   |  - Talks to Metal /  |
//   |  - Cookies        |   |  - JS Engine (V8)  |   |    DirectX / Vulkan  |
//   +-------------------+   +--------------------+   +----------------------+
//                                      ^
//                                      | IPC
//                           +--------------------+
//                           | STORAGE / UTILITY  |
//                           | - IndexedDB, Audio |
//                           | - Extensions       |
//                           +--------------------+
//
// Why is the Renderer Process sandboxed?
//   Because it executes untrusted HTML/CSS/JS downloaded from the internet.
//   The OS sandbox revokes direct filesystem, raw socket, and OS hardware
//   access. Whenever a page needs cookies, network, or IndexedDB, it must send
//   an IPC request to the privileged Browser/Network/Storage process, which
//   validates origin permissions first!
//
//   +------------------+----------------------------------------------------+
//   | Process          | Primary Responsibility                             |
//   +------------------+----------------------------------------------------+
//   | Browser Process  | Chrome UI, tab lifecycle, navigation, permissions  |
//   | Renderer Process | Per-site-instance DOM, CSS, JS, Layout, Paint      |
//   | Network Process  | DNS, TLS, HTTP requests, cookies, HTTP cache       |
//   | GPU Process      | Layer compositing, WebGL/Canvas raster to screen   |
//   | Storage/Utility  | IndexedDB/localStorage I/O, audio, extensions      |
//   +------------------+----------------------------------------------------+

console.log("\n=== CONCEPT 2: Browser Process IPC & Sandbox Model ===");
{
  function handleRendererRequest(rendererOrigin, targetOrigin, resourceType) {
    // Privileged Browser/Network/Storage processes enforce origin boundaries
    // instead of trusting the sandboxed Renderer Process blindly.
    if (resourceType === "localStorage" && rendererOrigin !== targetOrigin) {
      return {
        allowed: false,
        ipcChannel: "Renderer -> Browser -> Storage",
        reason: "Origin mismatch rejected by privileged process",
      };
    }
    if (resourceType === "rawFilesystem") {
      return {
        allowed: false,
        ipcChannel: "Renderer -> OS",
        reason: "Blocked by Renderer OS Sandbox (use File System Access API prompt)",
      };
    }
    return {
      allowed: true,
      ipcChannel: "Renderer -> Browser -> Network/Storage",
      reason: "Authorized",
    };
  }

  console.log("Same-origin storage IPC:", handleRendererRequest("https://app.test", "https://app.test", "localStorage"));
  console.log("Cross-origin storage IPC:", handleRendererRequest("https://evil.test", "https://bank.test", "localStorage"));
  console.log("Direct disk access:", handleRendererRequest("https://app.test", "local", "rawFilesystem"));
}

// ============================================================================
// CONCEPT 3: Site Isolation & Out-of-Process Iframes (OOPIF)
// ============================================================================
// Historically, a page containing `<iframe src="https://ads.example">` ran
// both the parent page and the ad iframe inside the SAME Renderer Process.
// CPU speculative execution side-channel attacks (like Spectre) proved that
// any JS running in the same process memory space could potentially leak bytes
// from cross-origin documents in that process!
//
// Solution — Site Isolation:
//   - Pages from different sites/origins NEVER share a Renderer Process.
//   - A cross-origin `<iframe>` is placed into its OWN Renderer Process
//     (called an Out-of-Process Iframe, or OOPIF).
//   - The Browser Process stitches their visual frames together in the GPU
//     Process and routes `postMessage()` safely across process boundaries.
//
// Bonus benefit:
//   If a heavy third-party ad iframe crashes or freezes, the parent page keeps
//   running!

console.log("\n=== CONCEPT 3: Site Isolation & OOPIF Allocation ===");
{
  function allocateProcessesForTab(mainOrigin, iframeOrigins, siteIsolationEnabled) {
    const pidMap = new Map();
    let nextPid = 2000;
    const getPid = (origin) => {
      const key = siteIsolationEnabled ? origin : "__shared_renderer__";
      if (!pidMap.has(key)) pidMap.set(key, nextPid++);
      return pidMap.get(key);
    };

    const mainPid = getPid(mainOrigin);
    const frames = iframeOrigins.map((origin) => ({
      origin,
      pid: getPid(origin),
      isOopif: getPid(origin) !== mainPid,
    }));
    return { mainOrigin, mainPid, frames };
  }

  console.log(
    "With Site Isolation:",
    allocateProcessesForTab("https://bank.test", ["https://bank.test", "https://ads.test"], true)
  );
  console.log(
    "Without Site Isolation:",
    allocateProcessesForTab("https://bank.test", ["https://bank.test", "https://ads.test"], false)
  );
}

// ============================================================================
// CONCEPT 4: Inside the Renderer Process (Threads & Responsibilities)
// ============================================================================
// Inside a single Renderer Process, work is split across specialized THREADS:
//
//   Renderer Process (One Site Instance)
//   ├── Main Thread
//   │     • Parses HTML -> DOM, CSS -> CSSOM
//   │     • Runs JavaScript (V8) & the Event Loop
//   │     • Computes Style, Layout (Reflow), and Paint display lists
//   │     • NOTE: Long JS tasks (>50ms) block input & rendering ("jank")!
//   ├── Compositor Thread
//   │     • Receives scroll/wheel/touch input from Browser Process
//   │     • Splits layers into tiles; updates `transform` / `opacity` / scroll
//   │       EVEN WHEN the Main Thread is busy!
//   ├── Raster Thread Pool (Worker Pool)
//   │     • Converts painted tiles into GPU bitmaps/textures (rasterization)
//   └── Web Worker Threads (Dedicated / Shared)
//         • Run background JS off the Main Thread (no direct DOM access)
//
// Key Interview Nuance:
//   Why can smooth scrolling and `transform` animations stay at 60fps even
//   while a heavy JS loop freezes clicks on the Main Thread?
//   Because input routing hits the **Compositor Thread** first! If the page
//   didn't register a non-passive blocking `wheel`/`touchstart` listener, the
//   Compositor Thread scrolls the cached GPU layers directly without waiting
//   for the Main Thread.

console.log("\n=== CONCEPT 4: Main Thread vs Compositor Thread Responsiveness ===");
{
  function simulateFrameDuringLongJsTask({ mainThreadBlockedMs, usesCompositorOnlyScroll }) {
    const frameBudgetMs = 16.67;
    const clickHandled = mainThreadBlockedMs <= frameBudgetMs;
    const scrollSmooth = usesCompositorOnlyScroll || mainThreadBlockedMs <= frameBudgetMs;

    return {
      mainThreadBlockedMs,
      clickHandledInFrame: clickHandled,
      scrollSmoothInFrame: scrollSmooth,
      reason: usesCompositorOnlyScroll
        ? "Compositor Thread scrolled cached GPU tiles independently of Main Thread"
        : "Non-passive listener forced Compositor to wait on blocked Main Thread",
    };
  }

  console.log("Passive/default scroll:", simulateFrameDuringLongJsTask({ mainThreadBlockedMs: 120, usesCompositorOnlyScroll: true }));
  console.log("Blocking wheel listener:", simulateFrameDuringLongJsTask({ mainThreadBlockedMs: 120, usesCompositorOnlyScroll: false }));
}

// ============================================================================
// CONCEPT 5: Engine Layers (Browser UI vs Browser Engine vs Rendering vs JS)
// ============================================================================
// People often confuse "V8" with "Chrome's rendering engine". They are separate!
//
//   +-----------------------------------------------------------------------+
//   | Browser UI (Tabs, Omnibox, Bookmarks, DevTools Shell)                 |
//   +-----------------------------------------------------------------------+
//   | Browser Engine / Coordinator (e.g., Chromium `content/` layer)        |
//   +----------------------------------+------------------------------------+
//   | Rendering Engine                 | JavaScript Engine                  |
//   |  - Blink (Chrome, Edge, Brave)   |  - V8 (Chrome, Edge, Node, Deno)   |
//   |  - WebKit (Safari, iOS browsers) |  - JavaScriptCore / Nitro (Safari) |
//   |  - Gecko (Firefox)               |  - SpiderMonkey (Firefox)          |
//   +----------------------------------+------------------------------------+
//
// - The Rendering Engine owns HTML/CSS parsing, DOM, CSSOM, Layout, and Paint.
// - The JS Engine ONLY knows ECMAScript (objects, functions, closures, Promises,
//   JIT compilation, GC). It does NOT implement `document` or `fetch` — the
//   Rendering Engine / WebIDL bindings expose those to JS!
// - Note on iOS: Historically all iOS browsers had to use WebKit (`WKWebView`).

console.log("\n=== CONCEPT 5: Browser Engine Matrix & Runtime Guard ===");
{
  const browserStacks = [
    { browser: "Chrome / Edge", renderingEngine: "Blink", jsEngine: "V8" },
    { browser: "Firefox", renderingEngine: "Gecko", jsEngine: "SpiderMonkey" },
    { browser: "Safari", renderingEngine: "WebKit", jsEngine: "JavaScriptCore (Nitro)" },
  ];
  console.table(browserStacks);

  function inspectEnvironmentSafely() {
    if (typeof window === "undefined" || typeof document === "undefined") {
      return {
        runtime: "Node.js (browser DOM globals guarded)",
        hasDomBindings: false,
      };
    }
    return {
      runtime: "Browser",
      userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "unknown",
      cores: typeof navigator !== "undefined" ? navigator.hardwareConcurrency : "N/A",
      navType:
        typeof performance !== "undefined"
          ? performance.getEntriesByType("navigation")[0]?.type ?? "unknown"
          : "unknown",
    };
  }
  console.log("Current runtime inspection:", inspectEnvironmentSafely());
}

// ============================================================================
// CONCEPT 6: End-to-End Navigation Lifecycle (URL -> Pixels on Screen)
// ============================================================================
// What happens step-by-step when you type `https://example.com` and hit Enter?
//
//   1. Input Handling (Browser Process - UI Thread):
//      - Decides whether input is a search query or a URL; formats URL.
//   2. BeforeUnload Check (Old Renderer, if any):
//      - Browser asks the current page if it has a `beforeunload` handler.
//   3. Network Request (Browser -> Network Process):
//      - Checks Service Worker interception, HSTS preload list, HTTP cache.
//      - Runs DNS lookup -> TCP 3-way handshake -> TLS handshake -> HTTP GET.
//   4. Response Inspection & Process Pick (Browser Process):
//      - Reads `Content-Type` (`text/html` vs `application/octet-stream` download)
//        and security headers (`X-Frame-Options`, `Cross-Origin-Opener-Policy`).
//      - Picks an existing Renderer or spawns a new one for the target origin.
//   5. Commit Navigation (Browser -> New Renderer via IPC):
//      - Network Process streams HTML bytes directly into the Renderer Process.
//      - Browser updates address bar and session history; `pagehide`/`unload`
//        fires on the old document.
//   6. Critical Rendering Path & Lifecycle Events (New Renderer):
//      - Parses HTML -> DOM, CSS -> CSSOM, executes JS, runs Layout & Paint,
//        commits layer tree to Compositor -> Raster -> GPU draws pixels.
//      - Fires `DOMContentLoaded` (HTML + deferred JS done), then `load`
//        (images/stylesheets/subframes done).

console.log("\n=== CONCEPT 6: Navigation Lifecycle Tracer ===");
{
  function traceNavigation(url, contentType = "text/html") {
    const steps = [
      `1. [Browser UI] Parse input -> ${url}`,
      `2. [Network] Check ServiceWorker / HTTP cache -> DNS -> TCP -> TLS -> GET`,
      `3. [Network -> Browser] Received headers (Content-Type: ${contentType})`,
    ];

    if (contentType !== "text/html") {
      steps.push(`4. [Browser] Non-document Content-Type -> hand off to Download Manager`);
      return steps;
    }

    steps.push(
      `4. [Browser] Allocate sandboxed Renderer Process for ${new URL(url).origin}`,
      `5. [Browser -> Renderer IPC] Commit navigation & stream HTML bytes`,
      `6. [Renderer Main Thread] Build DOM + CSSOM -> Render Tree -> Layout -> Paint`,
      `7. [Compositor + Raster + GPU] Rasterize tiles & present pixels to screen`,
      `8. [Renderer] Fire DOMContentLoaded -> window.load`
    );
    return steps;
  }

  traceNavigation("https://example.com/dashboard").forEach((s) => console.log(" ", s));
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Let's combine Multi-Process allocation, Site Isolation (OOPIFs), IPC logging,
// and crash containment into one cohesive Browser Simulator.
//
//   +------------------------+-----------------------------------------------+
//   | Concept                | Role in Simulator Below                       |
//   +------------------------+-----------------------------------------------+
//   | Multi-Process + IPC    | Separate Network, Browser, Renderer tracking  |
//   | Site Isolation (OOPIF) | Cross-origin <iframe> gets its own PID        |
//   | Process Reuse          | Same-origin tab reuses existing alive PID     |
//   | Blast Radius           | Crashing ad PID leaves bank & news tabs ALIVE |
//   +------------------------+-----------------------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  class BrowserSimulator {
    constructor({ maxProcesses = 4, siteIsolation = true } = {}) {
      this.maxProcesses = maxProcesses;
      this.siteIsolation = siteIsolation;
      this.processes = new Map(); // pid -> { pid, origin, tabs: Set, alive: boolean }
      this.nextPid = 100;
      this.tabs = new Map(); // tabId -> { url, origin, pid, iframes: [] }
      this.ipcLog = [];
    }

    _getOrigin(url) {
      try {
        return new URL(url).origin;
      } catch {
        return "null";
      }
    }

    _allocateRenderer(origin) {
      for (const proc of this.processes.values()) {
        if (!proc.alive) continue;
        if (this.siteIsolation && proc.origin === origin) {
          return proc;
        }
        if (!this.siteIsolation && this.processes.size >= this.maxProcesses) {
          return proc;
        }
      }

      const pid = this.nextPid++;
      const proc = { pid, origin, tabs: new Set(), alive: true };
      this.processes.set(pid, proc);
      this.ipcLog.push(`[Browser -> OS] Spawned Renderer PID ${pid} for ${origin}`);
      return proc;
    }

    openTab(tabId, url, iframeUrls = []) {
      const origin = this._getOrigin(url);
      this.ipcLog.push(`[Network] Fetching ${url} for ${tabId}`);
      const mainProc = this._allocateRenderer(origin);
      mainProc.tabs.add(tabId);

      const iframes = iframeUrls.map((iframeUrl) => {
        const iframeOrigin = this._getOrigin(iframeUrl);
        const iframeProc =
          this.siteIsolation && iframeOrigin !== origin
            ? this._allocateRenderer(iframeOrigin)
            : mainProc;
        return { url: iframeUrl, origin: iframeOrigin, pid: iframeProc.pid };
      });

      this.tabs.set(tabId, { url, origin, pid: mainProc.pid, iframes });
      this.ipcLog.push(
        `[Browser -> PID ${mainProc.pid}] Commit navigation: ${url} (${iframes.length} iframes)`
      );
    }

    crashProcess(pid) {
      const proc = this.processes.get(pid);
      if (!proc) return;
      proc.alive = false;
      this.ipcLog.push(`[OS -> Browser] Renderer PID ${pid} (${proc.origin}) CRASHED!`);
    }

    getTabHealth() {
      const report = [];
      for (const [tabId, tab] of this.tabs.entries()) {
        const mainAlive = this.processes.get(tab.pid)?.alive ?? false;
        const deadIframes = tab.iframes.filter(
          (f) => !(this.processes.get(f.pid)?.alive ?? false)
        );
        report.push({
          tabId,
          origin: tab.origin,
          pid: tab.pid,
          status: mainAlive ? "ALIVE" : "AW_SNAP",
          crashedOopifs: deadIframes.map((f) => f.origin),
        });
      }
      return report;
    }
  }

  const browser = new BrowserSimulator({ siteIsolation: true });
  browser.openTab("tab-1", "https://bank.example/dashboard", [
    "https://ads.thirdparty.example/banner",
  ]);
  browser.openTab("tab-2", "https://news.example/home");
  browser.openTab("tab-3", "https://bank.example/transfer");

  const adPid = browser.tabs.get("tab-1").iframes[0].pid;
  browser.crashProcess(adPid);

  console.log("IPC Log:");
  browser.ipcLog.forEach((entry) => console.log(" ", entry));
  console.log("\nTab Health after ad-iframe crash (Site Isolation contains blast radius):");
  console.table(browser.getTabHealth());
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Critical Rendering Path (CRP)     (See 3.02-critical-rendering-path.js)
//   2. Reflow, Repaint & Compositing     (See 3.03-reflow-repaint-and-compositing.js)
//   3. V8 JS Parsing & Execution         (See 3.07-javascript-parsing-and-execution.js)
//   4. Service Workers & Web Workers     (See 3.10-service-workers-web-workers-shared-workers.js)
//   5. DNS, TCP, TLS Handshake & CDN     (See 3.14-dns-tcp-tls-handshake-cdn.js)
//   6. Runtime Model & Event Loop        (See 2.02-runtime-model-call-stack-web-apis-queues-event-loop.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: Why did modern browsers move from single-process to multi-process?
//     -> Crash isolation, memory security (sandbox + per-origin processes),
//        and UI responsiveness.
//
// Q2: What is an OOPIF (Out-of-Process Iframe) and what security issue drove it?
//     -> A cross-origin `<iframe>` placed in its own Renderer Process (Site
//        Isolation) to prevent Spectre-style side-channel memory leaks.
//
// Q3: Which process actually handles DNS/TCP/TLS and cookies?
//     -> The Network Process (never directly inside the sandboxed Renderer).
//
// Q4: If the Renderer Main Thread is blocked for 500ms by a heavy loop, why can
//     scrolling still feel smooth on some pages?
//     -> The Compositor Thread handles scrolling of cached GPU layers unless
//        blocked by a non-passive `touchstart`/`wheel` listener.
//
// Q5: What is the difference between Blink and V8?
//     -> Blink is Chromium's Rendering Engine (HTML/CSS/DOM/Layout/Paint);
//        V8 is its JavaScript Engine (parses, JIT-compiles, executes, GCs JS).
//
// Q6 (Coding Challenge): Given a list of tabs + iframes and a `siteIsolation`
//     flag, compute the minimum number of Renderer Processes needed.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  function countRequiredRenderers(tabs, siteIsolation = true) {
    if (!siteIsolation) return tabs.length > 0 ? 1 : 0;
    const uniqueOrigins = new Set();
    for (const tab of tabs) {
      uniqueOrigins.add(new URL(tab.url).origin);
      for (const iframeUrl of tab.iframes || []) {
        uniqueOrigins.add(new URL(iframeUrl).origin);
      }
    }
    return uniqueOrigins.size;
  }

  const sampleTabs = [
    { url: "https://a.test/1", iframes: ["https://ads.test/x"] },
    { url: "https://a.test/2", iframes: ["https://a.test/embed"] },
    { url: "https://b.test/1", iframes: ["https://ads.test/y"] },
  ];

  console.log("Required Renderers (Site Isolation ON) :", countRequiredRenderers(sampleTabs, true)); // 3 (a.test, b.test, ads.test)
  console.log("Required Renderers (Site Isolation OFF):", countRequiredRenderers(sampleTabs, false)); // 1
}
