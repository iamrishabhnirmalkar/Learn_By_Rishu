/**
 * ============================================================================
 * 3.2 Critical Rendering Path (CRP) — Complete Deep Explanation
 * ============================================================================
 *
 * The Critical Rendering Path (CRP) is the exact pipeline the browser executes
 * to turn raw HTML, CSS, and JavaScript bytes into painted pixels on your
 * screen as fast as possible.
 *
 * We will break this topic into 6 core concepts:
 *   1. The 6 Stages of the Critical Rendering Path (DOM -> Pixels)
 *   2. DOM vs CSSOM Construction (Incremental vs Non-Incremental)
 *   3. Render Tree Rules (`display: none` vs `visibility: hidden` vs `opacity: 0`)
 *   4. Render-Blocking CSS vs Parser-Blocking JS (`async`, `defer`, `module`)
 *   5. The Preload Scanner (Speculative Parser) & Resource Hints
 *   6. CRP Lifecycle Milestones & Core Web Vitals (FP, FCP, LCP, DCL, Load)
 *
 * Followed by:
 *   7. Putting Everything Together (End-to-End CRP & Script Timeline Simulator)
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 3.02-critical-rendering-path.js
 */

"use strict";

// ============================================================================
// CONCEPT 1: The 6 Stages of the Critical Rendering Path
// ============================================================================
// Every time a page loads, the Renderer's Main Thread & Compositor walk this
// pipeline:
//
//   HTML Bytes ──► Characters ──► Tokens ──► Nodes ──► DOM Tree ──┐
//                                                                 ├──► Render Tree
//   CSS Bytes  ──► Characters ──► Tokens ──► Nodes ──► CSSOM ─────┘         │
//                                                                           ▼
//   Screen ◄── Composite ◄── Paint (Pixels) ◄── Layout (Geometry: x, y, w, h)
//
//   1. DOM Construction   : HTML markup -> Document Object Model tree.
//   2. CSSOM Construction : CSS stylesheets -> CSS Object Model tree.
//   3. Render Tree        : Combines DOM + CSSOM for VISIBLE nodes only.
//   4. Layout (Reflow)    : Computes exact box dimensions and (x, y) coords
//                           relative to the viewport.
//   5. Paint              : Emits draw commands (colors, text, borders, shadows).
//   6. Composite          : Stacks rasterized layers in z-order onto screen.

console.log("=== CONCEPT 1: CRP 6-Stage Pipeline Trace ===");
{
  const crpStages = [
    { stage: 1, name: "DOM Construction", input: "HTML bytes", output: "DOM Tree" },
    { stage: 2, name: "CSSOM Construction", input: "CSS bytes", output: "CSSOM Tree" },
    { stage: 3, name: "Render Tree", input: "DOM + CSSOM", output: "Visible RenderObjects" },
    { stage: 4, name: "Layout (Reflow)", input: "Render Tree + Viewport", output: "Box (x, y, w, h)" },
    { stage: 5, name: "Paint", input: "Layout Boxes", output: "Display Lists / Layers" },
    { stage: 6, name: "Composite", input: "Rasterized Tiles", output: "Final Screen Frame" },
  ];
  console.table(crpStages);
}

// ============================================================================
// CONCEPT 2: DOM vs CSSOM Construction (Why CSS Is Render-Blocking)
// ============================================================================
// HTML parsing is INCREMENTAL (streamed):
//   - As HTML chunks arrive over the network, the browser starts building the
//     DOM immediately without waiting for `</html>`.
//
// CSS parsing is BLOCKING for rendering:
//   - CSS rules cascade! A rule at line 900 (`p { color: red; }`) can override
//     line 10 (`p { color: blue; }`).
//   - If the browser painted before finishing CSS, the user would see a jarring
//     FOUC (Flash of Unstyled Content), followed by an expensive full reflow.
//   - Therefore, CSS is **render-blocking**: the browser holds off constructing
//     the Render Tree & Painting until all matching stylesheets are parsed.
//
// Pro Tip — Media Queries Unlock Non-Blocking CSS:
//   `<link rel="stylesheet" href="print.css" media="print">`
//   The browser STILL downloads `print.css` at low priority, but it does NOT
//   block initial screen rendering because `media="print"` does not match!

console.log("\n=== CONCEPT 2: Cascade & Media-Query Blocking Check ===");
{
  function isStylesheetRenderBlocking(linkAttrs, currentMedia = "screen", viewportWidth = 1280) {
    if (!linkAttrs.media || linkAttrs.media === "all" || linkAttrs.media === currentMedia) {
      return { href: linkAttrs.href, renderBlocking: true, reason: "Matches active media" };
    }
    if (linkAttrs.media.includes("max-width: 600px") && viewportWidth > 600) {
      return { href: linkAttrs.href, renderBlocking: false, reason: "Viewport > 600px" };
    }
    return { href: linkAttrs.href, renderBlocking: false, reason: `Non-matching media="${linkAttrs.media}"` };
  }

  console.log(isStylesheetRenderBlocking({ href: "main.css" }));
  console.log(isStylesheetRenderBlocking({ href: "print.css", media: "print" }));
  console.log(isStylesheetRenderBlocking({ href: "mobile.css", media: "(max-width: 600px)" }, "screen", 1280));
}

// ============================================================================
// CONCEPT 3: Render Tree Rules (`display: none` vs `visibility: hidden` vs `opacity: 0`)
// ============================================================================
// The Render Tree is NOT a 1-to-1 copy of the DOM!
//
//   +-------------------------+-------------------+---------------------------+
//   | Node / CSS Property     | In Render Tree?   | Occupies Layout Space?    |
//   +-------------------------+-------------------+---------------------------+
//   | `<head>`, `<meta>`,     | NO                | NO                        |
//   | `<script>`, `<style>`   |                   |                           |
//   | `display: none`         | NO                | NO (children excluded too)|
//   | `visibility: hidden`    | YES               | YES (invisible box)       |
//   | `opacity: 0`            | YES               | YES (clickable + painted) |
//   +-------------------------+-------------------+---------------------------+
//
// Why this matters:
//   - Toggling `display: none` <-> `block` forces Layout (Reflow) because the
//     element enters/leaves the Render Tree and shifts siblings.
//   - Toggling `opacity: 0` <-> `1` keeps the node in the Render Tree and can
//     run purely on the GPU Compositor Thread!

console.log("\n=== CONCEPT 3: Render Tree Builder ===");
{
  function buildRenderTree(domNode, cssRules) {
    const nonVisualTags = new Set(["head", "script", "style", "meta", "link"]);
    if (nonVisualTags.has(domNode.tag)) return null;

    const styles = {
      display: domNode.tag === "span" ? "inline" : "block",
      visibility: "visible",
      opacity: 1,
      ...(cssRules[domNode.selector] || {}),
    };

    if (styles.display === "none") return null;

    const children = (domNode.children || [])
      .map((child) => buildRenderTree(child, cssRules))
      .filter(Boolean);

    return { tag: domNode.tag, selector: domNode.selector, styles, children };
  }

  const dom = {
    tag: "html",
    selector: "html",
    children: [
      { tag: "head", selector: "head", children: [{ tag: "meta", selector: "meta" }] },
      {
        tag: "body",
        selector: "body",
        children: [
          { tag: "h1", selector: ".hero" },
          { tag: "div", selector: ".modal-closed" },
          { tag: "p", selector: ".spacer-hidden" },
          { tag: "button", selector: ".fade-btn" },
        ],
      },
    ],
  };

  const cssom = {
    ".hero": { fontSize: "32px" },
    ".modal-closed": { display: "none" },
    ".spacer-hidden": { visibility: "hidden" },
    ".fade-btn": { opacity: 0 },
  };

  console.log(JSON.stringify(buildRenderTree(dom, cssom), null, 2));
}

// ============================================================================
// CONCEPT 4: Parser-Blocking JS & The Hidden CSSOM-JS Dependency
// ============================================================================
// Why does a classic `<script src="app.js"></script>` pause HTML parsing?
//   Because JS can call `document.write()` to inject new HTML tokens or mutate
//   DOM nodes that haven't finished parsing yet!
//
// Hidden Gotcha (CSSOM blocks JS!):
//   Suppose `<link rel="stylesheet" href="slow.css">` is placed BEFORE
//   `<script src="app.js"></script>`.
//   When the parser hits `<script>`, `app.js` might call `getComputedStyle(el)`!
//   So the browser pauses BOTH JS execution AND HTML parsing until `slow.css`
//   finishes downloading and building CSSOM!
//
// Script Loading Modes:
//   HTML Parse: [====]         [====]     (classic: stops for fetch + exec)
//   Fetch+Exec:       [fetch][exec]
//
//   HTML Parse: [========]     [====]     (async: parallel fetch; pauses ONLY for exec, out of order!)
//   Fetch+Exec: [fetch---][exec]
//
//   HTML Parse: [============]            (defer / type="module": parallel fetch; runs in order AFTER parse, before DCL)
//   Fetch+Exec: [fetch---]   [exec]
//
//   +-------------------------+------------------+--------------------+----------------------+
//   | Attribute               | Parallel Fetch?  | Execution Timing   | Preserves Doc Order? |
//   +-------------------------+------------------+--------------------+----------------------+
//   | `<script>` (classic)    | No (blocks parse)| Immediately inline | Yes                  |
//   | `<script async>`        | Yes              | ASAP on download   | NO (race-prone)      |
//   | `<script defer>`        | Yes              | After HTML parsed  | Yes                  |
//   | `<script type="module">`| Yes              | Deferred by default| Yes (unless `async`) |
//   +-------------------------+------------------+--------------------+----------------------+

console.log("\n=== CONCEPT 4: Script Loading Timeline Simulator ===");
{
  function simulateScriptLoading(mode, { downloadMs, execMs, htmlParseRemainingMs }) {
    if (mode === "blocking") {
      const scriptDone = downloadMs + execMs;
      return { mode, scriptDoneMs: scriptDone, domContentLoadedMs: scriptDone + htmlParseRemainingMs };
    }
    if (mode === "async") {
      const scriptDone = downloadMs + execMs;
      const domReady = Math.max(htmlParseRemainingMs, downloadMs) + execMs;
      return { mode, scriptDoneMs: scriptDone, domContentLoadedMs: domReady };
    }
    if (mode === "defer" || mode === "module") {
      const parseComplete = Math.max(htmlParseRemainingMs, downloadMs);
      const scriptDone = parseComplete + execMs;
      return { mode, scriptDoneMs: scriptDone, domContentLoadedMs: scriptDone };
    }
    throw new Error(`Unknown mode: ${mode}`);
  }

  console.table(
    ["blocking", "async", "defer", "module"].map((mode) =>
      simulateScriptLoading(mode, { downloadMs: 120, execMs: 30, htmlParseRemainingMs: 100 })
    )
  );
}

// ============================================================================
// CONCEPT 5: The Preload Scanner & Resource Hints
// ============================================================================
// When a classic `<script>` blocks the main HTML parser, the browser doesn't
// sit completely idle. A lightweight secondary thread — the **Preload Scanner**
// (Speculative Parser) — scans ahead through the incoming HTML token stream
// to discover `<link>`, `<img>`, and `<script>` URLs and start fetching them
// early in parallel!
//
// Pitfall:
//   Resources created dynamically in JS (e.g., `import('./chart.js')` or
//   `img.src = ...` or CSS `background-image: url(...)` inside external CSS)
//   are INVISIBLE to the HTML preload scanner and get discovered late!
//
// Resource Hints (`<link rel="...">`):
//   - `dns-prefetch` : Resolves DNS for a third-party domain early.
//   - `preconnect`   : Opens DNS + TCP + TLS early (great for API/CDN origins).
//   - `preload`      : High-priority fetch for a resource needed on THIS page
//                      (e.g., hero LCP image or critical `.woff2` font; requires `as="..."`).
//   - `prefetch`     : Low-priority idle fetch for a LIKELY NEXT navigation.

console.log("\n=== CONCEPT 5: Preload Scanner Discovery Demo ===");
{
  function runPreloadScanner(htmlSnippet) {
    const discovered = [];
    const tagRegex = /<(script|img|link)\b[^>]*(?:src|href)=["']([^"']+)["'][^>]*>/gi;
    let match;
    while ((match = tagRegex.exec(htmlSnippet)) !== null) {
      discovered.push({ tag: match[1].toLowerCase(), url: match[2] });
    }
    return discovered;
  }

  const sampleHtml = `
    <link rel="stylesheet" href="/styles.css">
    <script src="/blocking-vendor.js"></script>
    <img src="/hero.webp" alt="Hero">
    <!-- Note: JS-injected images inside blocking-vendor.js won't appear here! -->
  `;
  console.log("Resources discovered early by Preload Scanner:", runPreloadScanner(sampleHtml));
}

// ============================================================================
// CONCEPT 6: CRP Milestones & Core Web Vitals (FP, FCP, LCP, DCL, Load)
// ============================================================================
// - FP  (First Paint): First non-default background pixel painted.
// - FCP (First Contentful Paint): First text, image, `<svg>`, or non-blank
//   `<canvas>` painted.
// - LCP (Largest Contentful Paint): Render time of the largest image or text
//   block visible in the initial viewport (Core Web Vital target: <= 2.5s).
// - DOMContentLoaded (DCL): HTML fully parsed AND deferred scripts executed.
//   Does NOT wait for images or async scripts.
// - `window.load`: Document AND all subresources (images, CSS, iframes) loaded.
//
// Common Misconception:
//   "DOMContentLoaded waits for all images to download." -> FALSE! `DCL` fires
//   as soon as HTML is parsed and deferred scripts execute. `window.onload` is
//   the event that waits for images and stylesheets.

console.log("\n=== CONCEPT 6: Browser Paint Timing Inspection (Guarded) ===");
{
  function inspectCrpMetricsInBrowser() {
    if (
      typeof window === "undefined" ||
      typeof document === "undefined" ||
      typeof performance === "undefined" ||
      !performance.getEntriesByType
    ) {
      return { runtime: "Node.js (guarded)", info: "PerformancePaintTiming runs in a browser." };
    }
    return performance.getEntriesByType("paint").map((p) => ({
      name: p.name,
      startTimeMs: Math.round(p.startTime),
    }));
  }
  console.log(inspectCrpMetricsInBrowser());
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Let's simulate an entire page load CRP timeline, comparing an unoptimized
// `<head>` (blocking CSS + blocking JS + hidden hero image) against an optimized
// setup (`defer`, `preload` hero, non-blocking print CSS).
//
//   +-------------------------+-----------------------------------------------+
//   | CRP Concept             | Impact in Simulation Below                    |
//   +-------------------------+-----------------------------------------------+
//   | Render-blocking CSS     | Delays FCP & blocks classic JS execution      |
//   | Classic vs `defer` JS   | `defer` frees HTML parser to finish earlier   |
//   | `preload` hint          | Pulls LCP hero image forward onto network     |
//   +-------------------------+-----------------------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  function simulatePageCrp({ cssMs, jsMode, jsFetchMs, jsExecMs, htmlParseMs, heroImgMs, heroPreloaded }) {
    let fcpMs = 0;
    let dclMs = 0;

    if (jsMode === "blocking") {
      // Classic script waits for HTML parse start + CSSOM + own fetch + exec
      const jsReadyToRun = Math.max(cssMs, jsFetchMs);
      const jsDone = jsReadyToRun + jsExecMs;
      dclMs = jsDone + htmlParseMs;
      fcpMs = Math.max(cssMs, jsDone);
    } else {
      // Deferred script downloads in parallel; parser finishes uninterrupted
      dclMs = Math.max(htmlParseMs, jsFetchMs, cssMs) + jsExecMs;
      fcpMs = Math.max(cssMs, htmlParseMs);
    }

    const heroStart = heroPreloaded ? 0 : dclMs;
    const lcpMs = Math.max(fcpMs, heroStart + heroImgMs);
    const loadMs = lcpMs;

    return { jsMode, heroPreloaded, fcpMs, dclMs, lcpMs, loadMs };
  }

  console.table([
    simulatePageCrp({
      cssMs: 140,
      jsMode: "blocking",
      jsFetchMs: 180,
      jsExecMs: 50,
      htmlParseMs: 80,
      heroImgMs: 200,
      heroPreloaded: false,
    }),
    simulatePageCrp({
      cssMs: 140,
      jsMode: "defer",
      jsFetchMs: 180,
      jsExecMs: 50,
      htmlParseMs: 80,
      heroImgMs: 200,
      heroPreloaded: true,
    }),
  ]);
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Multi-Process Browser Architecture (See 3.01-how-the-browser-works-architecture.js)
//   2. Reflow, Repaint & Compositing      (See 3.03-reflow-repaint-and-compositing.js)
//   3. DOM Manipulation & Traversal       (See 3.04-dom-manipulation-and-traversal.js)
//   4. V8 JS Parsing & Execution          (See 3.07-javascript-parsing-and-execution.js)
//   5. Browser Caching & HTTP Headers     (See 3.09-caching-and-browser-caching.js)
//   6. DNS, TCP, TLS & CDNs               (See 3.14-dns-tcp-tls-handshake-cdn.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: Why is `visibility: hidden` in the Render Tree while `display: none` is not?
//     -> `visibility: hidden` still occupies layout box geometry and shifts
//        siblings; `display: none` removes the box completely.
//
// Q2: Why can a slow `<link rel="stylesheet">` block a `<script>` placed after it?
//     -> JS might inspect computed styles (`getComputedStyle`), so the engine
//        delays running the classic script until CSSOM finishes.
//
// Q3: Which runs in guaranteed document order before `DOMContentLoaded`:
//     `async` or `defer`?
//     -> `defer` (and `<script type="module">` without `async`).
//
// Q4: What does `rel="preload"` do differently from `rel="prefetch"`?
//     -> `preload` is high-priority for the CURRENT navigation; `prefetch` is
//        low-priority speculative loading for a FUTURE navigation.
//
// Q5 (Coding Challenge): Write `isRenderTreeVisible(node)` that returns true
//     only when a node participates in the Render Tree (not `<head>`/`<script>`
//     and not `display: none`).

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  function isRenderTreeVisible(node) {
    const nonVisual = new Set(["head", "meta", "link", "script", "style"]);
    if (nonVisual.has(node.tag)) return false;
    if (node.display === "none") return false;
    return true;
  }

  console.log("head tag       :", isRenderTreeVisible({ tag: "head", display: "block" })); // false
  console.log("display:none   :", isRenderTreeVisible({ tag: "div", display: "none" })); // false
  console.log("visibility:hid :", isRenderTreeVisible({ tag: "p", display: "block", visibility: "hidden" })); // true
  console.log("opacity:0      :", isRenderTreeVisible({ tag: "button", display: "inline-block", opacity: 0 })); // true
}
