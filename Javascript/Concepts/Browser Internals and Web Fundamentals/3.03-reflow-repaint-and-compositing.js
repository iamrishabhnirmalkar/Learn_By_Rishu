/**
 * ============================================================================
 * 3.3 Reflow, Repaint, and Compositing — Complete Deep Explanation
 * ============================================================================
 *
 * Once a page loads, every DOM update, scroll, hover, or animation re-enters
 * the browser's rendering pipeline. Understanding which stages a CSS or DOM
 * mutation triggers is the difference between a janky 15fps UI and a silky
 * 60/120fps web application.
 *
 * We will break this topic into 6 core concepts:
 *   1. The 3 Frame Rendering Paths (Layout -> Paint -> Composite)
 *   2. CSS Properties Classified by Pipeline Cost
 *   3. Layout Thrashing (Forced Synchronous Layout) & How to Prevent It
 *   4. GPU Compositing Layers, Promotion Triggers & Layer Explosion
 *   5. `requestAnimationFrame` (rAF) & the 16.67ms Frame Budget
 *   6. CSS Containment (`contain` & `content-visibility: auto`)
 *
 * Followed by:
 *   7. Putting Everything Together (Frame Budget & Thrashing Simulator)
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 3.03-reflow-repaint-and-compositing.js
 */

"use strict";

// ============================================================================
// CONCEPT 1: The 3 Frame Rendering Paths (Reflow vs Repaint vs Composite)
// ============================================================================
// When you change a style or mutate the DOM, the browser enters the rendering
// pipeline at the earliest affected stage:
//
//   Path A (Most Expensive — Reflow / Layout):
//     JS/Style ──► [ Layout ] ──► [ Paint ] ──► [ Composite ] ──► Screen
//     Triggered when geometry changes (width, height, position, DOM insert).
//     Reflow ALWAYS forces Paint + Composite!
//
//   Path B (Medium Cost — Repaint):
//     JS/Style ────────────────► [ Paint ] ──► [ Composite ] ──► Screen
//     Triggered when appearance changes without geometry shifts (color,
//     background-color, box-shadow, visibility). Skips Layout!
//
//   Path C (Cheapest — Composite Only):
//     JS/Style ──────────────────────────────► [ Composite ] ──► Screen
//     Triggered when updating `transform` or `opacity` on a promoted layer.
//     Skips BOTH Layout and Paint; runs directly on the GPU Compositor Thread!
//
// Why Reflow is so expensive:
//   Changing the width or font-size of ONE `<div>` can push its siblings,
//   wrap text differently, resize its parent container, and shift the footer
//   below it — forcing a recursive geometry walk across the tree.

console.log("=== CONCEPT 1: Pipeline Cost Breakdown ===");
{
  const paths = [
    { path: "Reflow (Layout)", stagesRun: "Style -> Layout -> Paint -> Composite", relativeCost: "HIGH" },
    { path: "Repaint (Paint)", stagesRun: "Style -> Paint -> Composite", relativeCost: "MEDIUM" },
    { path: "Composite Only", stagesRun: "Style -> Composite (GPU Thread)", relativeCost: "LOW (60/120fps ideal)" },
  ];
  console.table(paths);
}

// ============================================================================
// CONCEPT 2: CSS Properties Classified by Pipeline Cost
// ============================================================================
//   +------------------------------------+----------------------------------+
//   | CSS Property Group                 | Triggered Pipeline Stages        |
//   +------------------------------------+----------------------------------+
//   | `width`, `height`, `margin`,       | Layout -> Paint -> Composite     |
//   | `padding`, `top`, `left`, `display`|                                  |
//   | `font-size`, `border-width`        |                                  |
//   +------------------------------------+----------------------------------+
//   | `color`, `background-color`,       | Paint -> Composite               |
//   | `border-radius`, `box-shadow`,     | (no geometry shift)              |
//   | `visibility`, `outline`            |                                  |
//   +------------------------------------+----------------------------------+
//   | `transform` (translate/scale/rot), | Composite Only                   |
//   | `opacity` (when promoted to layer) | (Main Thread Paint skipped!)     |
//   +------------------------------------+----------------------------------+
//
// Classic Performance Upgrade:
//   - BAD  : Animating `left: 0 -> 200px` triggers Layout + Paint every frame.
//   - GOOD : Animating `transform: translateX(0 -> 200px)` triggers Composite
//            only on the GPU!

console.log("\n=== CONCEPT 2: CSS Property Stage Classifier ===");
{
  const CSS_PIPELINE_STAGE = {
    width: "Layout -> Paint -> Composite",
    height: "Layout -> Paint -> Composite",
    top: "Layout -> Paint -> Composite",
    left: "Layout -> Paint -> Composite",
    margin: "Layout -> Paint -> Composite",
    "font-size": "Layout -> Paint -> Composite",
    color: "Paint -> Composite",
    "background-color": "Paint -> Composite",
    "box-shadow": "Paint -> Composite",
    visibility: "Paint -> Composite",
    transform: "Composite Only",
    opacity: "Composite Only",
  };

  function classifyCssChange(prop) {
    return CSS_PIPELINE_STAGE[prop] || "Inspect via DevTools Performance/Layers";
  }

  ["left", "box-shadow", "transform", "opacity"].forEach((prop) => {
    console.log(`  ${prop.padEnd(14)} => ${classifyCssChange(prop)}`);
  });
}

// ============================================================================
// CONCEPT 3: Layout Thrashing (Forced Synchronous Layout)
// ============================================================================
// Normally, the browser is smart: it queues style/DOM WRITES and batches ONE
// Layout pass at the end of the frame.
//
// How developers accidentally break that batching:
//   If you WRITE a layout-affecting property, and IMMEDIATELY READ a layout
//   metric (`offsetWidth`, `offsetHeight`, `clientWidth`, `scrollTop`,
//   `getBoundingClientRect()`, `getComputedStyle(el).width`), the browser CANNOT
//   wait until the end of the frame — it MUST flush Layout synchronously RIGHT
//   NOW to give you an accurate number!
//
// Putting Write -> Read -> Write -> Read inside a loop causes N synchronous
// reflows in a single frame. That pathological pattern is **Layout Thrashing**.
//
// How to Fix Layout Thrashing:
//   1. Batch ALL DOM READS first, then ALL DOM WRITES (Read -> Read -> Write -> Write).
//   2. Use `ResizeObserver` / `IntersectionObserver` instead of polling geometry.
//   3. Use `requestAnimationFrame` (or a read/write scheduler like FastDOM).

console.log("\n=== CONCEPT 3: Layout Thrashing vs Read/Write Batching ===");
{
  class SimulatedLayoutEngine {
    constructor(itemCount) {
      this.boxes = Array.from({ length: itemCount }, (_, i) => ({ id: i, width: 100 + i * 5 }));
      this.layoutDirty = false;
      this.reflowCount = 0;
    }

    readWidth(index) {
      if (this.layoutDirty) {
        // Forced Synchronous Layout!
        this.reflowCount++;
        this.layoutDirty = false;
      }
      return this.boxes[index].width;
    }

    writeWidth(index, newWidth) {
      this.boxes[index].width = newWidth;
      this.layoutDirty = true;
    }

    endOfFrameFlush() {
      if (this.layoutDirty) {
        this.reflowCount++;
        this.layoutDirty = false;
      }
    }
  }

  const N = 100;
  // BAD: Write then Read in loop -> N reflows!
  const thrashing = new SimulatedLayoutEngine(N);
  for (let i = 0; i < N; i++) {
    thrashing.writeWidth(i, 200);
    thrashing.readWidth(i);
  }
  thrashing.endOfFrameFlush();

  // GOOD: Batch all Reads, then all Writes -> 1 reflow!
  const batched = new SimulatedLayoutEngine(N);
  const widths = [];
  for (let i = 0; i < N; i++) widths.push(batched.readWidth(i));
  for (let i = 0; i < N; i++) batched.writeWidth(i, widths[i] + 10);
  batched.endOfFrameFlush();

  console.log({ thrashingReflows: thrashing.reflowCount, batchedReflows: batched.reflowCount });
}

// ============================================================================
// CONCEPT 4: GPU Compositing Layers & Layer Explosion
// ============================================================================
// How does the Compositor animate `transform` without repainting?
//   The browser promotes the element into its own GPU-backed **Compositor Layer**
//   (a bitmap texture stored in GPU VRAM). Moving or fading that layer simply
//   updates a GPU transformation matrix!
//
// Common Layer Promotion Triggers:
//   - `will-change: transform` or `will-change: opacity`
//   - 3D transforms (`transform: translateZ(0)` / `translate3d(...)`)
//   - Active CSS animations/transitions on `transform` or `opacity`
//   - `<video>`, `<canvas>`, WebGL, `position: fixed`
//   - Implicit promotion: Overlapping another promoted layer with higher z-index!
//
// Pitfall — Layer Explosion (GPU VRAM Exhaustion):
//   Each layer uses `width * height * 4` bytes of GPU memory (4x more at 2x
//   Retina DPR!). Slapping `will-change: transform` on `*` or 500 list cards
//   can exhaust GPU VRAM and crash mobile tabs.
//   Rule: Apply `will-change` only to actively animating elements, and remove
//   it once the animation completes.

console.log("\n=== CONCEPT 4: GPU Compositor Layer VRAM Estimator ===");
{
  function estimateLayerMemoryMB({ width, height, dpr = 2, layerCount = 1 }) {
    const bytesPerPixel = 4; // RGBA
    const bytesPerLayer = width * dpr * (height * dpr) * bytesPerPixel;
    return Number(((bytesPerLayer * layerCount) / (1024 * 1024)).toFixed(2));
  }

  console.log("1 hero card layer (400x300 @ 2x DPR):", estimateLayerMemoryMB({ width: 400, height: 300, dpr: 2, layerCount: 1 }), "MB");
  console.log("500 list cards promoted (layer explosion!):", estimateLayerMemoryMB({ width: 400, height: 300, dpr: 2, layerCount: 500 }), "MB");
}

// ============================================================================
// CONCEPT 5: `requestAnimationFrame` (rAF) & Frame Budget
// ============================================================================
// At 60Hz, the monitor refreshes every **16.67ms** (only **8.33ms** at 120Hz!).
// Everything — input events, JS, `rAF` callbacks, Style, Layout, Paint, and
// Composite — must finish inside that budget or the browser drops a frame!
//
// Why `requestAnimationFrame(cb)` beats `setTimeout(cb, 16)`:
//   1. VSync Alignment: `rAF` runs right before Style/Layout/Paint for each
//      display frame; `setTimeout` drifts and can fire twice in one frame or
//      miss a frame completely.
//   2. High-Res Timestamp: Receives `DOMHighResTimeStamp` for smooth delta-time
//      physics/animations independent of refresh rate (60Hz vs 120Hz).
//   3. Battery Friendly: Automatically pauses in hidden/background tabs.

console.log("\n=== CONCEPT 5: Guarded rAF & Delta-Time Frame Helper ===");
{
  function scheduleVisualUpdate(callback) {
    if (typeof requestAnimationFrame === "function") {
      return requestAnimationFrame(callback);
    }
    // Node.js fallback simulation (explicitly guarded for Node execution)
    const fakeTimestamp = Date.now();
    callback(fakeTimestamp);
    return null;
  }

  scheduleVisualUpdate((ts) => {
    console.log("Visual frame callback ran cleanly (timestamp):", ts);
  });
}

// ============================================================================
// CONCEPT 6: CSS Containment (`contain` & `content-visibility: auto`)
// ============================================================================
// Normally, mutating a leaf node inside a deep widget forces the browser to
// check layout across neighboring subtrees. CSS Containment creates an
// optimization boundary:
//   - `contain: layout` -> Internal geometry changes cannot affect outside boxes.
//   - `contain: paint`  -> Descendants never paint outside this element's box.
//   - `contain: style`  -> Counters/quotes don't escape.
//   - `contain: content`-> Shorthand for `layout paint style`.
//   - `content-visibility: auto` (with `contain-intrinsic-size`): Skips Layout
//     and Paint completely for offscreen sections until scrolled near viewport!

console.log("\n=== CONCEPT 6: Offscreen Rendering Skip Simulation ===");
{
  function measureRenderWork(sections, { useContentVisibility }) {
    let layoutMs = 0;
    for (const sec of sections) {
      if (useContentVisibility && !sec.nearViewport) continue;
      layoutMs += sec.costMs;
    }
    return { useContentVisibility, totalRenderMs: layoutMs };
  }

  const pageSections = [
    { id: "hero", nearViewport: true, costMs: 4 },
    { id: "pricing", nearViewport: false, costMs: 12 },
    { id: "reviews", nearViewport: false, costMs: 18 },
    { id: "footer", nearViewport: false, costMs: 6 },
  ];

  console.log("Without content-visibility:", measureRenderWork(pageSections, { useContentVisibility: false }));
  console.log("With content-visibility:auto:", measureRenderWork(pageSections, { useContentVisibility: true }));
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Let's combine property pipeline classification, Layout Thrashing detection,
// and frame budget checking (16.67ms @ 60fps) into a Frame Performance Auditor.
//
//   +---------------------------+-------------------------------------------+
//   | Concept                   | Role in Frame Auditor Below               |
//   +---------------------------+-------------------------------------------+
//   | Pipeline Classification   | Scores Layout vs Paint vs Composite ops   |
//   | Layout Thrashing          | Flags synchronous read-after-write bursts |
//   | 16.67ms Frame Budget      | Determines if frame stays at 60fps        |
//   +---------------------------+-------------------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  function auditFrameOperations(ops, budgetMs = 16.67) {
    let dirty = false;
    let totalMs = 0;
    let forcedReflows = 0;

    for (const op of ops) {
      if (op.kind === "write") {
        dirty = true;
        if (op.prop === "transform" || op.prop === "opacity") totalMs += 0.3;
        else if (op.prop === "color" || op.prop === "background-color") totalMs += 1.5;
        else totalMs += 4.5; // Layout-triggering write
      } else if (op.kind === "read" && dirty) {
        forcedReflows++;
        totalMs += 5.0; // Synchronous layout flush cost
        dirty = false;
      }
    }
    if (dirty) totalMs += 4.0; // End-of-frame flush

    return {
      totalMs: Number(totalMs.toFixed(2)),
      forcedReflows,
      droppedFrame: totalMs > budgetMs,
    };
  }

  const jankyFrame = [
    { kind: "write", prop: "width" },
    { kind: "read", metric: "offsetWidth" },
    { kind: "write", prop: "width" },
    { kind: "read", metric: "offsetWidth" },
    { kind: "write", prop: "width" },
  ];

  const smoothFrame = [
    { kind: "read", metric: "offsetWidth" },
    { kind: "read", metric: "offsetWidth" },
    { kind: "write", prop: "transform" },
    { kind: "write", prop: "opacity" },
  ];

  console.log("Janky frame audit :", auditFrameOperations(jankyFrame));
  console.log("Smooth frame audit:", auditFrameOperations(smoothFrame));
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Critical Rendering Path (CRP)     (See 3.02-critical-rendering-path.js)
//   2. DOM Manipulation & Batching       (See 3.04-dom-manipulation-and-traversal.js)
//   3. Passive Listeners & Scroll Perf   (See 3.06-events-bubbling-capturing-delegation-propagation.js)
//   4. Browser DevTools Performance Tab  (See 3.15-browser-devtools-skills.js)
//   5. Timers & rAF Scheduling           (See 2.11-timers-and-scheduling-apis.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: Why does animating `left` cause more work than animating `transform: translateX()`?
//     -> `left` triggers Layout -> Paint -> Composite every frame; `transform`
//        on a promoted layer runs Composite-only on the GPU Thread.
//
// Q2: What exact sequence triggers Forced Synchronous Layout (Layout Thrashing)?
//     -> Writing a layout-affecting style/DOM mutation, then immediately reading
//        a geometry property (`offsetWidth`, `getBoundingClientRect()`, etc.).
//
// Q3: Does changing `box-shadow` trigger Reflow?
//     -> No, `box-shadow` triggers Repaint + Composite (skips Layout).
//
// Q4: Why can `will-change: transform` on 1,000 elements hurt performance?
//     -> Layer explosion: each promoted layer consumes GPU VRAM and compositing
//        management overhead.
//
// Q5 (Coding Challenge): Reorder a list of `{ type: 'read' | 'write', key }`
//     DOM operations using FastDOM batching (all reads before all writes) so
//     zero forced reflows occur.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  function batchDomOps(ops) {
    const reads = ops.filter((o) => o.type === "read");
    const writes = ops.filter((o) => o.type === "write");
    return [...reads, ...writes];
  }

  const interleaved = [
    { type: "write", key: "card1.width=200px" },
    { type: "read", key: "card2.offsetWidth" },
    { type: "write", key: "card2.width=220px" },
    { type: "read", key: "card1.offsetWidth" },
  ];
  console.log("Batched order (0 thrashing):", batchDomOps(interleaved).map((o) => `${o.type}:${o.key}`));
}
