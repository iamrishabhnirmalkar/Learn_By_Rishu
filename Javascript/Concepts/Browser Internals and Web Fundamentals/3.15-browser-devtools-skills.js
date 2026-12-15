/**
 * @fileoverview 3.15 Browser DevTools Skills
 * @topic 3.15 Browser DevTools Skills
 * @summary Covers practical DevTools debugging workflows for Performance flame
 *          charts & Long Tasks, Memory heap snapshots & leaks, Network
 *          waterfalls, Rendering/Layers for CLS & compositing, and Console/Sources.
 */

"use strict";

/* ============================================================================
 * Q1. How do you diagnose a sluggish UI or scroll jank using the Performance panel?
 * ============================================================================
 * Answer:
 * 1. Record with CPU throttling (4x slowdown) to expose bottlenecks hidden on
 *    fast dev laptops.
 * 2. Check the Main Thread flame chart & Frames track:
 *    - Red-cornered Long Tasks (>50ms) block input and inflate INP (Interaction
 *      to Next Paint).
 *    - Color coding: Yellow = Scripting (JS), Purple = Style/Layout (look for
 *      "Forced reflow" warning triangles!), Green = Paint/Composite.
 * 3. Use "Bottom-Up" and "Call Tree" sorted by Self Time / Total Time to locate
 *    the exact hot function, and enable "Enable advanced paint instrumentation"
 *    if debugging heavy Paint storms.
 */

/* ============================================================================
 * Q2. How do you find a JavaScript memory leak in the Memory panel?
 * ============================================================================
 * Answer:
 * Use the "Three-Snapshot Technique" (Heap Snapshot):
 * 1. Trigger GC (trash icon), take Snapshot 1 (baseline).
 * 2. Perform the suspect user flow (e.g., open & close a modal 5 times),
 *    trigger GC, take Snapshot 2.
 * 3. Repeat once more, take Snapshot 3.
 * 4. Select Snapshot 3 -> Switch view to "Objects allocated between Snapshot 1
 *    and Snapshot 2" (or filter by `Detached` to spot Detached HTMLDivElement /
 *    FiberNode retainers!).
 * 5. Inspect the "Retainers" tree at the bottom to see WHICH closure, global,
 *    event listener, or `Map` is still holding a reference preventing GC.
 */

/* ============================================================================
 * Q3. How do you read a Network Waterfall and identify bottlenecks?
 * ============================================================================
 * Answer:
 * Clicking a request -> Timing tab reveals:
 * - Queueing / Stalled: Waiting for one of HTTP/1.1's 6 connection slots or
 *   main-thread priority.
 * - DNS Lookup -> Initial Connection (TCP) -> SSL (TLS): Cold connection cost
 *   (fixable via `preconnect`, HTTP/2, CDN).
 * - Waiting for server response (TTFB): Backend/DB latency or uncached SSR.
 * - Content Download: Large unminified/uncompressed payload (check `Content-Encoding`
 *   `br`/`gzip` and size vs resource size).
 * Also check the `Initiator` column to see *which* script/line triggered a late
 * waterfall chain (preventing good LCP).
 */

/* ============================================================================
 * Q4. Which DevTools panels debug Layout Shifts (CLS), Repaints, and GPU Layers?
 * ============================================================================
 * Answer:
 * Open Command Menu (`Cmd/Ctrl + Shift + P`) -> "Show Rendering":
 * - "Paint flashing": Highlights areas repainted in green in real time (helps
 *   spot unintentional repaints during scroll/hover).
 * - "Layout Shift Regions": Flashes blue boxes on elements causing CLS.
 * - "Core Web Vitals" / Performance Insights: Captures exact CLS culprit nodes.
 * - "Layers" panel: Visualizes 3D compositor layers, paint count, and GPU
 *   memory usage per layer (exposes `will-change` layer explosion).
 */

/* ============================================================================
 * Q5. Name high-leverage Console & Sources tricks every frontend engineer uses.
 * ============================================================================
 * Answer:
 * - Console DOM shortcuts: `$0` (currently inspected element in Elements tab),
 *   `$_` (last evaluated result), `monitorEvents($0, 'click')`, `copy(obj)`.
 * - Conditional Breakpoints & Logpoints (Sources): Log values in production
 *   minified/live code WITHOUT editing source files or pausing execution!
 * - DOM Breakpoints (Elements -> Break on -> Subtree modifications / Attribute
 *   modifications): Catch mystery code mutating an element.
 * - XHR/fetch Breakpoints & Event Listener Breakpoints.
 * - Local Overrides (Sources -> Overrides): Patch live prod JS/CSS locally and
 *   reload to test fixes instantly.
 */

// ============================================================================
// Runnable Simulation: Long-Task & Waterfall Analyzer + Heap Diff Helper
// ============================================================================

function analyzeTrace(tasks) {
  const FRAME_BUDGET_MS = 16.67;
  const LONG_TASK_MS = 50;

  const longTasks = tasks.filter((t) => t.durationMs > LONG_TASK_MS);
  const forcedReflows = tasks.filter((t) => t.forcedReflow);
  const totalBlockingTime = tasks.reduce(
    (sum, t) => sum + Math.max(0, t.durationMs - LONG_TASK_MS),
    0
  );

  return {
    totalTasks: tasks.length,
    droppedFrameRiskCount: tasks.filter((t) => t.durationMs > FRAME_BUDGET_MS).length,
    longTaskCount: longTasks.length,
    forcedReflowCount: forcedReflows.length,
    totalBlockingTimeMs: Number(totalBlockingTime.toFixed(1)),
    topCulprit: [...tasks].sort((a, b) => b.durationMs - a.durationMs)[0],
  };
}

function compareHeapSnapshots(snap1, snap2) {
  const delta = [];
  for (const [constructorName, stats2] of Object.entries(snap2)) {
    const stats1 = snap1[constructorName] || { count: 0, retainedBytes: 0 };
    const countDiff = stats2.count - stats1.count;
    const bytesDiff = stats2.retainedBytes - stats1.retainedBytes;
    if (countDiff > 0 || bytesDiff > 0) {
      delta.push({
        constructorName,
        countDelta: `+${countDiff}`,
        retainedKBDelta: `+${(bytesDiff / 1024).toFixed(1)} KB`,
        suspectLeak: constructorName.startsWith("Detached") || countDiff >= 5,
      });
    }
  }
  return delta;
}

// Browser-only Long Task observer safely guarded for Node.js
function observeLongTasksInBrowser(onLongTask) {
  if (typeof PerformanceObserver === "undefined") {
    return "Guarded (Node.js): PerformanceObserver('longtask') only runs in browser.";
  }
  const observer = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      onLongTask({ name: entry.name, durationMs: entry.duration });
    }
  });
  observer.observe({ type: "longtask", buffered: true });
  return observer;
}

function runDemo() {
  console.log("=== 3.15 Browser DevTools Skills Demo ===");

  const sampleTrace = [
    { name: "clickHandler -> renderList", durationMs: 88, forcedReflow: true },
    { name: "parseAnalyticsPayload", durationMs: 62, forcedReflow: false },
    { name: "hoverComposite", durationMs: 2.4, forcedReflow: false },
    { name: "scrollListener", durationMs: 21, forcedReflow: true },
  ];
  console.log("Performance Trace Summary:");
  console.log(analyzeTrace(sampleTrace));

  const snapshot1 = {
    DetachedHTMLDivElement: { count: 0, retainedBytes: 0 },
    ClosureRetainer: { count: 10, retainedBytes: 20480 },
    ChartPoint: { count: 100, retainedBytes: 8000 },
  };
  const snapshot2 = {
    DetachedHTMLDivElement: { count: 6, retainedBytes: 491520 },
    ClosureRetainer: { count: 16, retainedBytes: 512000 },
    ChartPoint: { count: 100, retainedBytes: 8000 },
  };
  console.log("\nHeap Snapshot Delta (Leak Candidates):");
  console.table(compareHeapSnapshots(snapshot1, snapshot2));

  console.log("\nBrowser Observer Guard:", observeLongTasksInBrowser(console.log));
}

runDemo();
