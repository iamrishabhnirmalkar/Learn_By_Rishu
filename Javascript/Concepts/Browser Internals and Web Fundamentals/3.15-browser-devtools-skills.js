/**
 * ============================================================================
 * 3.15 Browser DevTools Skills — Complete Deep Explanation
 * ============================================================================
 *
 * Senior frontend engineers do not guess why a page feels slow, leaks RAM, or
 * fails in production — they measure and isolate the root cause inside Browser
 * DevTools. Knowing which panel answers which question turns hours of random
 * console.log debugging into a 2-minute root-cause diagnosis.
 *
 * We will break this topic into 6 core concepts:
 *   1. Performance Panel: Flame Charts, Long Tasks (>50ms), INP & Forced Reflows
 *   2. Memory Panel: Heap Snapshots, Three-Snapshot Technique & Retainer Trees
 *   3. Network Panel: Waterfalls, Timing Breakdown, Initiator Chains & Throttling
 *   4. Rendering & Layers Panels: Paint Flashing, CLS Regions & GPU Layer Explosion
 *   5. Sources & Breakpoints: Conditional Breakpoints, Logpoints, DOM & XHR Traps
 *   6. Console Power Shortcuts & Local Overrides (`$0`, `$_`, `monitorEvents`, Overrides)
 *
 * Followed by:
 *   7. Putting Everything Together (Trace + Waterfall + Heap Leak Diagnostic Suite)
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 3.15-browser-devtools-skills.js
 */

"use strict";

// ============================================================================
// CONCEPT 1: Performance Panel — Flame Charts, Long Tasks & Forced Reflows
// ============================================================================
// A smooth 60 FPS browser frame has a budget of **16.67 ms** (or 8.33 ms at
// 120 Hz). Any Main Thread task exceeding **50 ms** is flagged as a **Long
// Task** (red triangle corner in DevTools), blocking clicks/typing and hurting
// **INP (Interaction to Next Paint)** and **TBT (Total Blocking Time)**.
//
// Reading the Main Thread Flame Chart (Top-Down Call Stack over Time):
//
//   Time --->   0ms         20ms        40ms        60ms        80ms
//   Task Bar:   [=================== Long Task (82ms, red flag) =================]
//   Stack 1:    [ Yellow: clickHandler (JS Scripting)                            ]
//   Stack 2:      [ Yellow: updateRows ] [Purple: Layout (Forced Reflow!)] [Green: Paint]
//
// Color Legend in Chrome Performance Panel:
//   - Yellow -> Scripting (JS execution, parsing, GC)
//   - Purple -> Rendering (Style recalculation & Layout / Reflow)
//   - Green  -> Painting & Compositing
//   - Gray   -> System / Idle
//
// Two Pro Workflows:
//   1. Always record with **4x CPU slowdown** so bottlenecks hidden on a fast
//      M-series laptop show up clearly like on mid-range mobile phones!
//   2. Switch to **Bottom-Up** sorted by **Self Time** to immediately spot the
//      exact leaf function burning CPU, and watch for purple **"Forced reflow"**
//      warning triangles caused by reading `offsetHeight` right after mutating
//      styles in a loop ("layout thrashing").

console.log("=== CONCEPT 1: Performance Flame Chart & TBT Analyzer ===");
{
  function analyzePerformanceTrace(tasks) {
    const FRAME_BUDGET_MS = 16.67;
    const LONG_TASK_MS = 50;

    const longTasks = tasks.filter((t) => t.durationMs > LONG_TASK_MS);
    const forcedReflows = tasks.filter((t) => t.forcedReflow);
    // TBT = sum of (duration - 50ms) for every Long Task!
    const totalBlockingTimeMs = tasks.reduce(
      (sum, t) => sum + Math.max(0, t.durationMs - LONG_TASK_MS),
      0
    );

    return {
      totalTasks: tasks.length,
      jankRiskTasks: tasks.filter((t) => t.durationMs > FRAME_BUDGET_MS).length,
      longTaskCount: longTasks.length,
      forcedReflowCount: forcedReflows.length,
      totalBlockingTimeMs: Number(totalBlockingTimeMs.toFixed(1)),
      topCulprit: [...tasks].sort((a, b) => b.durationMs - a.durationMs)[0]?.name,
    };
  }

  console.log(
    analyzePerformanceTrace([
      { name: "clickHandler -> renderList", durationMs: 88, forcedReflow: true },
      { name: "parseAnalyticsPayload", durationMs: 62, forcedReflow: false },
      { name: "hoverComposite", durationMs: 2.4, forcedReflow: false },
      { name: "scrollListener", durationMs: 21, forcedReflow: true },
    ])
  );
}

// ============================================================================
// CONCEPT 2: Memory Panel — Finding Leaks with the Three-Snapshot Technique
// ============================================================================
// JavaScript has automatic Garbage Collection (mark-and-sweep), yet apps still
// leak memory when forgotten references keep objects reachable from GC roots
// (e.g., `window`, global Maps, unremoved `addEventListener`, un-cleared
// `setInterval`, or closures holding huge arrays).
//
// The Three-Snapshot Technique (Eliminates Initialization Noise):
//   1. Open suspect page -> Click Trash Can (Force GC) -> Take **Snapshot 1**.
//   2. Perform suspect flow (e.g., open & close modal 5x) -> Force GC -> **Snapshot 2**.
//   3. Repeat the exact same flow 5x -> Force GC -> **Snapshot 3**.
//   4. Select Snapshot 3 -> Switch dropdown from "Summary" to:
//        **"Objects allocated between Snapshot 1 and Snapshot 2"**
//      (Anything surviving BOTH flows + forced GC is a genuine leak candidate!)
//
// What to Look For:
//   - Filter Class Filter by **`Detached`**: Spots `Detached HTMLDivElement` or
//     `Detached FiberNode` — DOM subtrees removed from the document yet still
//     pinned in RAM by a JS reference!
//   - Click an object -> Read the **Retainers** pane at the bottom from top to
//     bottom to see the exact variable/closure/listener holding it alive.

console.log("\n=== CONCEPT 2: Heap Snapshot Delta Detector ===");
{
  function compareHeapSnapshots(snapBefore, snapAfter) {
    const suspects = [];
    for (const [ctor, afterStats] of Object.entries(snapAfter)) {
      const beforeStats = snapBefore[ctor] || { count: 0, retainedBytes: 0 };
      const countDelta = afterStats.count - beforeStats.count;
      const bytesDelta = afterStats.retainedBytes - beforeStats.retainedBytes;
      if (countDelta > 0 || bytesDelta > 0) {
        suspects.push({
          constructorName: ctor,
          countDelta: `+${countDelta}`,
          retainedKBDelta: `+${(bytesDelta / 1024).toFixed(1)} KB`,
          likelyLeak: ctor.startsWith("Detached") || countDelta >= 5,
        });
      }
    }
    return suspects;
  }

  console.table(
    compareHeapSnapshots(
      {
        DetachedHTMLDivElement: { count: 0, retainedBytes: 0 },
        ClosureRetainer: { count: 10, retainedBytes: 20480 },
        ChartPoint: { count: 100, retainedBytes: 8000 },
      },
      {
        DetachedHTMLDivElement: { count: 6, retainedBytes: 491520 },
        ClosureRetainer: { count: 16, retainedBytes: 512000 },
        ChartPoint: { count: 100, retainedBytes: 8000 },
      }
    )
  );
}

// ============================================================================
// CONCEPT 3: Network Panel — Waterfalls, Timing Bars & Initiator Chains
// ============================================================================
// A Network Waterfall reveals *sequential dependency chains* that destroy LCP:
//
//   index.html   [===]
//   app.js           [======]
//   user.json               [====]
//   hero.webp                     [=========]  <-- 4-step serial chain!
//
// Clicking any request -> **Timing** tab shows each segment:
//   - **Queueing / Stalled**: Waiting for HTTP/1.1's 6-connection cap or
//     higher-priority requests (check the **Priority** column!).
//   - **DNS / Initial Connection (TCP) / SSL (TLS)**: Cold origin handshakes.
//   - **Waiting for server response (TTFB)**: Backend compute / DB / SSR time.
//   - **Content Download**: Payload size over current bandwidth (enable
//     `Content-Encoding: br` or split oversized bundles).
//
// Essential Network Toolbar Habits:
//   - Check **"Disable cache"** while debugging assets, and test under
//     **"Fast 3G" / "Slow 4G"** throttling.
//   - Check the **Initiator** column (hover for full stack trace) to see *which*
//     script triggered a request.
//   - Check the **Size** column: `120 kB / 450 kB` = compressed wire size vs
//     uncompressed size; `(memory cache)` / `(disk cache)` / `(ServiceWorker)`
//     shows cache hits immediately!

console.log("\n=== CONCEPT 3: Network Waterfall Critical-Path Analyzer ===");
{
  function analyzeWaterfall(requests) {
    const endTime = Math.max(...requests.map((r) => r.startMs + r.durationMs));
    const bottlenecks = requests
      .map((r) => ({
        url: r.url,
        startMs: r.startMs,
        durationMs: r.durationMs,
        dominantPhase: r.ttfbMs > r.downloadMs ? "Server TTFB / Handshake" : "Payload Download",
        initiator: r.initiator,
      }))
      .sort((a, b) => b.durationMs - a.durationMs);
    return { totalWaterfallMs: endTime, slowest: bottlenecks[0], requests: bottlenecks };
  }

  const report = analyzeWaterfall([
    { url: "/index.html", startMs: 0, durationMs: 90, ttfbMs: 70, downloadMs: 20, initiator: "navigation" },
    { url: "/app.js", startMs: 90, durationMs: 210, ttfbMs: 40, downloadMs: 170, initiator: "index.html:12" },
    { url: "/api/user", startMs: 300, durationMs: 340, ttfbMs: 320, downloadMs: 20, initiator: "app.js:84" },
  ]);
  console.log("Total Waterfall Duration:", report.totalWaterfallMs, "ms | Slowest:", report.slowest.url);
  console.table(report.requests);
}

// ============================================================================
// CONCEPT 4: Rendering & Layers Panels — CLS, Paint Storms & GPU Memory
// ============================================================================
// Press `Cmd/Ctrl + Shift + P` inside DevTools -> type **"Show Rendering"**:
//   - **Paint flashing**: Flashes green rectangles on screen whenever pixels
//     repaint. If hovering a button flashes the entire page green, you have an
//     unintended layout/paint cascade!
//   - **Layout Shift Regions**: Highlights elements moving unexpectedly in blue
//     (pinpoints **CLS — Cumulative Layout Shift** culprits like unsized images
//     or late-injected banners).
//   - **Core Web Vitals / Performance Insights**: Shows live LCP, CLS, INP.
//
// Open **"Layers"** panel (via Command Menu):
//   - Displays 3D compositor layers, paint count, and GPU memory cost.
//   - Common Bug: Adding `will-change: transform` to 500 table rows promotes
//     500 separate GPU textures, blowing up mobile GPU RAM ("layer explosion")!

console.log("\n=== CONCEPT 4: Compositor Layer Memory Estimator ===");
{
  function estimateGpuLayerMemoryMB(layerCount, widthPx, heightPx, bytesPerPixel = 4) {
    const totalBytes = layerCount * widthPx * heightPx * bytesPerPixel;
    return Number((totalBytes / (1024 * 1024)).toFixed(2));
  }

  console.log("10 normal promoted cards (300x200) :", estimateGpuLayerMemoryMB(10, 300, 200), "MB");
  console.log("500 abused will-change rows (800x60):", estimateGpuLayerMemoryMB(500, 800, 60), "MB (layer explosion!)");
}

// ============================================================================
// CONCEPT 5: Sources Panel — Surgical Breakpoints & Logpoints
// ============================================================================
// Stop littering codebases with `console.log("here 1")` and rebuilding!
//   1. **Logpoints** (Right-click line gutter -> "Add logpoint"):
//      Prints expressions (`'userId:', user.id, 'total:', cart.total`) into
//      Console WITHOUT pausing execution and WITHOUT editing source files!
//      Works even on minified production bundles (with source maps or pretty-print `{}`).
//   2. **Conditional Breakpoints** (Right-click gutter -> "Add conditional breakpoint"):
//      Pauses ONLY when an expression is truthy (e.g., `index === 499` inside a
//      1,000-item loop).
//   3. **DOM Breakpoints** (Elements tab -> Right-click node -> Break on):
//      - *Subtree modifications*
//      - *Attribute modifications* (catches mystery code toggling `display: none`)
//      - *Node removal*
//   4. **XHR / fetch Breakpoints** & **Event Listener Breakpoints**:
//      Pause automatically whenever `fetch` URL contains `/checkout` or on
//      any `click` / `keydown` event before your handler even runs.

console.log("\n=== CONCEPT 5: Breakpoint Selection Cheat Sheet ===");
{
  const breakpointGuide = [
    { mystery: "Which line mutated `el.style.display`?", tool: "Elements -> Break on -> Attribute modifications" },
    { mystery: "Only breaks on iteration #412 of a loop", tool: "Sources -> Conditional Breakpoint (`i === 412`)" },
    { mystery: "Need live trace without pausing prod UI", tool: "Sources -> Logpoint" },
    { mystery: "Who fired this rogue API request?", tool: "Sources -> XHR/fetch Breakpoints (URL contains)" },
  ];
  console.table(breakpointGuide);
}

// ============================================================================
// CONCEPT 6: Console Power Shortcuts & Local Overrides
// ============================================================================
// High-leverage Console utilities built directly into Chrome/Edge/Firefox DevTools:
//   - `$0`  : Currently selected DOM node in the Elements tab (`$1` = previous).
//   - `$_`  : Return value of the most recently evaluated Console expression.
//   - `$(selector)` / `$$(selector)` : `querySelector` / `Array.from(querySelectorAll)`.
//   - `monitorEvents($0, 'click')` / `unmonitorEvents($0)`: Logs DOM events live.
//   - `copy(obj)` : Copies formatted JSON of any object straight to OS clipboard!
//   - `console.table(arr)` / `console.time('label')` / `console.trace()`.
//
// **Local Overrides** (Sources -> Overrides -> Select local folder):
//   Lets you edit ANY live production JS, CSS, or HTML file right inside
//   DevTools, save it locally, and reload the page — Chrome serves your patched
//   file instead of the server's, letting you test production bug fixes locally!

console.log("\n=== CONCEPT 6: Guarded Browser PerformanceObserver Helper ===");
{
  function observeLongTasksSafely(onLongTask) {
    if (typeof window === "undefined" || typeof PerformanceObserver === "undefined") {
      return "Guarded (Node.js): PerformanceObserver('longtask') runs only in browsers.";
    }
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        onLongTask({ name: entry.name, durationMs: entry.duration });
      }
    });
    observer.observe({ type: "longtask", buffered: true });
    return observer;
  }

  console.log(observeLongTasksSafely(console.log));
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Diagnostic triage helper that maps a user-reported symptom to the exact
// DevTools panel, metric, and root-cause workflow.

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  function diagnoseSymptom(symptom) {
    const playbook = {
      "slow-typing-or-scroll-jank": {
        panel: "Performance (4x CPU throttle)",
        lookFor: "Red Long Tasks (>50ms), purple Forced Reflow warnings, Bottom-Up Self Time",
      },
      "tab-crashes-or-ram-grows": {
        panel: "Memory (Three-Snapshot Technique)",
        lookFor: "Objects allocated between Snap 1 & 2, `Detached` DOM nodes, Retainers tree",
      },
      "slow-initial-page-load": {
        panel: "Network Waterfall + Initiator",
        lookFor: "Serial request chains, high TTFB, missing `br`/`gzip`, cold TLS",
      },
      "page-jumps-while-loading": {
        panel: "Rendering -> Layout Shift Regions",
        lookFor: "Blue flashing boxes, missing width/height on images/ads (CLS)",
      },
      "mystery-dom-mutation": {
        panel: "Elements -> Break on -> Attribute/Subtree",
        lookFor: "Call stack captured at the exact line mutating the DOM node",
      },
    };
    return playbook[symptom] || { panel: "Console + Sources", lookFor: "Reproduce with Logpoints" };
  }

  console.table(
    [
      "slow-typing-or-scroll-jank",
      "tab-crashes-or-ram-grows",
      "slow-initial-page-load",
      "page-jumps-while-loading",
      "mystery-dom-mutation",
    ].map((s) => ({ symptom: s, ...diagnoseSymptom(s) }))
  );
}

// Concept Summary Table:
//   +-------------------+----------------------------------------------------+
//   | DevTools Panel    | Primary Diagnostic Power                           |
//   +-------------------+----------------------------------------------------+
//   | Performance       | Long Tasks (>50ms), INP, Forced Reflows, Self Time |
//   | Memory            | 3-Snapshot Heap Diff, Detached DOM, Retainer Tree  |
//   | Network           | Waterfall chains, Timing breakdown, Cache hits     |
//   | Rendering/Layers  | Paint flashing, CLS regions, GPU texture memory    |
//   | Sources           | Logpoints, Conditional/DOM/XHR Breakpoints, Override|
//   | Console           | `$0`, `$_`, `monitorEvents`, `copy()`, `table()`   |
//   +-------------------+----------------------------------------------------+

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Reflow, Repaint & GPU Compositing   (See 3.03-reflow-repaint-and-compositing.js)
//   2. Critical Rendering Path & LCP/CLS   (See 3.02-critical-rendering-path.js)
//   3. DNS, TCP, TLS & Waterfall Timing    (See 3.14-dns-tcp-tls-handshake-cdn.js)
//   4. Caching Headers in Network Panel    (See 3.09-caching-and-browser-caching.js)
//   5. Offloading Long Tasks to Workers    (See 3.10-service-workers-web-workers-shared-workers.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Answers Before Checking!)
// ============================================================================
// Q1: Why do you take THREE heap snapshots instead of just one when hunting a
//     memory leak?
//     -> Comparing Snapshots 1 -> 2 -> 3 isolates objects allocated *and still
//        retained* across repeated user flows after forced GC, filtering out
//        normal app startup allocations.
//
// Q2: What does a purple "Layout" bar with a red warning triangle inside a
//     yellow JS Scripting block indicate?
//     -> A **Forced Reflow** (reading layout geometry like `offsetHeight`
//        synchronously right after invalidating styles).
//
// Q3: How do you log variables inside a live production function without
//     editing source files or pausing execution?
//     -> Add a **Logpoint** in the Sources panel gutter.
//
// Q4: What does `$0` refer to in the DevTools Console?
//     -> The DOM element currently selected in the Elements panel.
//
// Q5: If a modal was removed from the DOM (`el.remove()`), why would `Detached
//     HTMLDivElement` still appear in a Heap Snapshot?
//     -> A JavaScript reference (closure, event listener, Map, or global) is
//        still holding onto that DOM node, preventing Garbage Collection.
//
// Q6 (Coding): Write a small helper `computeTbt(taskDurationsMs)` that computes
//     Total Blocking Time (the sum of time above 50ms for every Long Task).

console.log("\n=== SECTION 9: Quiz Verification (TBT Calculator) ===");
{
  function computeTbt(taskDurationsMs) {
    return taskDurationsMs.reduce((tbt, ms) => tbt + (ms > 50 ? ms - 50 : 0), 0);
  }

  console.log("Task durations [12, 48, 85, 120, 30] -> TBT =", computeTbt([12, 48, 85, 120, 30]), "ms");
  // Expected: (85 - 50) + (120 - 50) = 35 + 70 = 105 ms
}
