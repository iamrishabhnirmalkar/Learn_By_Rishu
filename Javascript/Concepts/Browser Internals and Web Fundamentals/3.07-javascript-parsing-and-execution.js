/**
 * ============================================================================
 * 3.7 JavaScript Parsing and Execution — Complete Deep Explanation
 * ============================================================================
 *
 * When a browser's Network Process finishes streaming a `.js` file into the
 * Renderer Process, V8 (or SpiderMonkey / JavaScriptCore) doesn't magically run
 * raw text. Every byte goes through parsing, bytecode generation, speculative
 * JIT optimization, and garbage collection.
 *
 * We will break this topic into 6 core concepts:
 *   1. The V8 Execution Pipeline (Scanner -> AST -> Ignition -> Maglev/TurboFan)
 *   2. Eager Parsing vs Lazy Parsing (Pre-Parser) & Parse Cost on Mobile
 *   3. Hidden Classes (Shapes / Maps) & Inline Caches (ICs)
 *   4. JIT Speculation & Deoptimization (Bailout)
 *   5. Execution Context (Creation Phase vs Execution Phase) & Call Stack vs Heap
 *   6. Generational Garbage Collection (Orinoco) & Top Browser Memory Leaks
 *
 * Followed by:
 *   7. Putting Everything Together (Shape Registry + Multi-Tier JIT Simulator)
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 3.07-javascript-parsing-and-execution.js
 */

"use strict";

// ============================================================================
// CONCEPT 1: The V8 Compilation & Execution Pipeline
// ============================================================================
// JavaScript is NOT purely "interpreted" — modern engines combine fast-startup
// bytecode interpretation with multi-tier JIT (Just-In-Time) compilation:
//
//   UTF-8/16 Bytes
//        │
//        ▼
//   [ Scanner / Lexer ]  ──► Tokens (`const`, `function`, `{`)
//        │
//        ▼
//   [ Parser ]           ──► Abstract Syntax Tree (AST) + Scope Tree
//        │
//        ▼
//   [ Ignition ]         ──► Bytecode (runs fast immediately + records Type Feedback)
//        │
//        ├── (warm) ──► [ Sparkplug ] (non-optimizing baseline machine code)
//        │
//        ├── (hot)  ──► [ Maglev ]    (fast mid-tier optimizing JIT)
//        │
//        └── (very hot) ► [ TurboFan ] (heavily optimized machine code)
//                              │
//                     (type assumption breaks!)
//                              ▼
//                        Deoptimize back to Ignition Bytecode!
//
// Why Bytecode + Tiered JIT instead of AOT compiling everything upfront?
//   Ahead-of-time full optimization of 2MB of JS would delay page startup by
//   hundreds of milliseconds. Ignition starts executing right away while JIT
//   compilers optimize only the "hot" functions that actually run repeatedly!

console.log("=== CONCEPT 1: V8 Pipeline Tier Summary ===");
{
  const v8Tiers = [
    { tier: "Scanner + Parser", output: "Tokens -> AST", role: "Syntax check + scope tree" },
    { tier: "Ignition", output: "Bytecode", role: "Fast startup + collects type feedback" },
    { tier: "Sparkplug / Maglev", output: "Baseline / Mid-tier JIT", role: "Speeds up warm/hot code quickly" },
    { tier: "TurboFan", output: "Optimized Machine Code", role: "Peak speed via speculative assumptions" },
  ];
  console.table(v8Tiers);
}

// ============================================================================
// CONCEPT 2: Eager Parsing vs Lazy Parsing (Pre-Parser)
// ============================================================================
// Parsing JS on low-end mobile CPUs is one of the costliest startup steps
// (1MB of compressed JS can mean 3–4MB of raw JS taking 100ms+ to parse/compile).
//
// How V8 avoids wasted work:
//   - Eager Parsing: Full AST, scope resolution, and bytecode generation for
//     top-level code that executes immediately.
//   - Lazy Parsing (Pre-Parser): Functions that are declared but NOT invoked
//     yet are only lightly syntax-checked (skipping full AST & bytecode!).
//     Full parsing happens lazily only if/when the function is actually called.
//
// Why Wrapping an IIFE in Parens `(function(){ ... })()` Matters:
//   If a bundler wraps a module in a normal function that executes right away,
//   explicit parens `(function(){...})()` signal V8 to **eagerly parse** it
//   once instead of pre-parsing and then immediately re-parsing milliseconds later!
//
// Best Practice for Apps:
//   Code-splitting (`import("./heavyModal.js")`) beats lazy parsing because
//   unneeded code is neither downloaded nor parsed on initial page load!

console.log("\n=== CONCEPT 2: Eager vs Lazy Parse Cost Model ===");
{
  function estimateStartupParseMs(functions) {
    let eagerMs = 0;
    let lazyPreParseMs = 0;
    for (const fn of functions) {
      if (fn.calledAtStartup) {
        eagerMs += fn.fullParseMs;
      } else {
        // Pre-parser is roughly ~2x faster than full AST + bytecode generation
        lazyPreParseMs += fn.fullParseMs * 0.5;
      }
    }
    return {
      withoutLazyParsingMs: functions.reduce((s, f) => s + f.fullParseMs, 0),
      withLazyParsingMs: Number((eagerMs + lazyPreParseMs).toFixed(1)),
    };
  }

  console.log(
    estimateStartupParseMs([
      { name: "bootApp", calledAtStartup: true, fullParseMs: 20 },
      { name: "exportPdfModal", calledAtStartup: false, fullParseMs: 40 },
      { name: "adminAnalytics", calledAtStartup: false, fullParseMs: 60 },
    ])
  );
}

// ============================================================================
// CONCEPT 3: Hidden Classes (Shapes / Maps) & Inline Caches (ICs)
// ============================================================================
// Unlike C++/Java structs, JS objects are dynamic key-value bags. Doing a slow
// hash-table lookup on every `point.x` would cripple performance.
//
// How V8 makes `point.x` nearly as fast as a C struct offset read:
//   1. **Hidden Class (Map / Shape)**: V8 groups objects that share the same
//      property names added in the EXACT SAME ORDER under a single Shape
//      describing exact memory offsets (`x` at +0, `y` at +8).
//   2. **Inline Cache (IC)**: At a call site like `getX(p) { return p.x; }`,
//      V8 caches `(Shape#1 -> offset 0)`.
//      - **Monomorphic IC** (1 Shape seen): Blazing fast direct offset read!
//      - **Polymorphic IC** (2–4 Shapes seen): Small inline check table.
//      - **Megamorphic IC** (5+ Shapes seen): Falls back to global/dictionary lookup!
//
// Rules for Shape-Friendly Code:
//   - Initialize all properties in `constructor()` in the same order.
//   - Avoid conditionally adding fields later in different orders.
//   - Avoid `delete obj.prop` on hot objects (can transition to slow dictionary
//     mode); set `obj.prop = undefined` or `null` instead.

console.log("\n=== CONCEPT 3: Hidden Class Shape Transitions ===");
{
  class HiddenClassRegistry {
    constructor() {
      this.shapes = new Map();
      this.nextId = 1;
    }

    getShape(keys) {
      const sig = keys.join("|");
      if (!this.shapes.has(sig)) {
        this.shapes.set(sig, `Shape#${this.nextId++}(${sig || "empty"})`);
      }
      return this.shapes.get(sig);
    }
  }

  const registry = new HiddenClassRegistry();
  const pointA = registry.getShape(["x", "y"]); // Shape#1
  const pointB = registry.getShape(["x", "y"]); // Reuses Shape#1 -> Monomorphic!
  const pointC = registry.getShape(["y", "x"]); // New Shape#2 -> Polymorphic!

  console.log({ pointA, pointB, pointC, totalShapes: registry.shapes.size });
}

// ============================================================================
// CONCEPT 4: JIT Speculation & Deoptimization (Bailout)
// ============================================================================
// Because JS is dynamically typed, `function add(a, b) { return a + b; }` could
// receive numbers, strings, or objects.
//   - If Ignition's Type Feedback shows `add` was called 1,000 times with
//     31-bit integers (Smis), TurboFan compiles `add` into direct CPU `ADD`
//     instructions guarded by a tiny type check!
//   - If call #1,001 passes `add("7", 8)`, the guard fails -> **Deoptimization**
//     (Bailout): V8 discards/bypasses the optimized machine code and safely
//     resumes in Ignition bytecode!

// ============================================================================
// CONCEPT 5: Execution Context (Creation vs Execution) & Memory Regions
// ============================================================================
// When V8 runs global code or calls a function, it creates an Execution Context:
//   - **Creation Phase**: Sets up Lexical/Variable Environments, hoists
//     `function` declarations, `var` (`undefined`), and `let`/`const` (TDZ),
//     binds `this`, and links `[[Scopes]]` (outer lexical environment).
//   - **Execution Phase**: Runs statements, pushes/pops frames on the **Call Stack**
//     (fixed size; deep recursion throws `RangeError: Maximum call stack size exceeded`),
//     and allocates objects/closures in the **Memory Heap**.

console.log("\n=== CONCEPT 5: Call Stack Depth Guard Demo ===");
{
  function safeRecursiveSum(n, acc = 0) {
    if (n <= 0) return acc;
    return safeRecursiveSum(n - 1, acc + n);
  }
  console.log("Recursive sum(100):", safeRecursiveSum(100));
}

// ============================================================================
// CONCEPT 6: Generational Garbage Collection & Browser Memory Leaks
// ============================================================================
// V8's garbage collector (**Orinoco**) relies on the **Generational Hypothesis**
// ("most objects die very young", e.g., temporary strings/VNodes in a render):
//
//   +-----------------------------------------------------------------------+
//   | YOUNG GENERATION (New Space / Semi-Space: From-Space <-> To-Space)    |
//   |   - Small (~1-16MB), fast Scavenger (Cheney's copying collector)      |
//   |   - Evacuates surviving objects; survivors of 2 scavenges promote ->  |
//   +-----------------------------------|-----------------------------------+
//                                       ▼
//   +-----------------------------------------------------------------------+
//   | OLD GENERATION (Old Space)                                            |
//   |   - Large; collected via concurrent Mark-Sweep-Compact                |
//   +-----------------------------------------------------------------------+
//
// Top 4 Real-World Browser Memory Leaks:
//   1. **Detached DOM Trees**: Removing a `<div id="modal">` from the DOM while
//      a JS variable, array, or event listener still references it keeps the
//      entire DOM subtree alive in memory!
//   2. **Forgotten Timers / Global Listeners**: `setInterval` or
//      `window.addEventListener("resize", fn)` never cleared on component unmount.
//   3. **Unbounded Caches**: Caching API results or DOM nodes in a plain `Map`
//      instead of `WeakMap` (for object keys) or a bounded LRU cache.
//   4. **Closures Retaining Large Outer Variables**: Two closures in the same
//      parent scope share one Context object — one small live closure can keep
//      a huge buffer referenced by an unused sibling variable!

console.log("\n=== CONCEPT 6: WeakMap vs Strong Map for DOM Metadata ===");
{
  // WeakMap allows GC to reclaim the node once no other strong references exist
  const domMetadata = new WeakMap();
  let fakeDomNode = { tag: "DIV", id: "tooltip" };
  domMetadata.set(fakeDomNode, { openCount: 3 });

  console.log("Has metadata while referenced?", domMetadata.has(fakeDomNode));
  fakeDomNode = null; // Node is now eligible for GC along with its WeakMap entry!
  console.log("After clearing strong ref, node & metadata become GC-eligible.");
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Cohesive simulator tracking Ignition Type Feedback, Tier-up to TurboFan,
// Deoptimization on mixed types, and IC Monomorphic vs Polymorphic transitions.
//
//   +------------------------------+------------------------------------------+
//   | V8 Concept                   | Role in Simulator Below                  |
//   +------------------------------+------------------------------------------+
//   | Ignition Type Feedback       | Records observed argument pair types     |
//   | Hot Tier-Up (TurboFan)       | Optimizes after consistent warm calls    |
//   | Deoptimization (Bailout)     | Drops back to Ignition on type mismatch  |
//   | Inline Cache State           | Monomorphic -> Polymorphic -> Megamorphic|
//   +------------------------------+------------------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  class MiniV8Engine {
    constructor() {
      this.calls = 0;
      this.observedArgTypes = null;
      this.tier = "Ignition(Bytecode)";
      this.deoptCount = 0;
      this.seenShapes = new Set();
    }

    runAdd(a, b) {
      this.calls++;
      const pairType = `${typeof a}+${typeof b}`;

      if (this.observedArgTypes === null) {
        this.observedArgTypes = pairType;
      } else if (this.observedArgTypes !== pairType && this.tier === "TurboFan(MachineCode)") {
        this.tier = "Ignition(Deoptimized)";
        this.deoptCount++;
        this.observedArgTypes = "mixed";
      }

      if (this.calls >= 5 && this.observedArgTypes === "number+number") {
        this.tier = "TurboFan(MachineCode)";
      }

      return { result: a + b, tier: this.tier, deoptCount: this.deoptCount };
    }

    readPropX(obj) {
      const shape = Object.keys(obj).join("|");
      this.seenShapes.add(shape);
      let icState = "Monomorphic";
      if (this.seenShapes.size >= 2 && this.seenShapes.size <= 4) icState = "Polymorphic";
      else if (this.seenShapes.size >= 5) icState = "Megamorphic";
      return { x: obj.x, shape, icState };
    }
  }

  const v8 = new MiniV8Engine();
  console.log("JIT Warmup & Deoptimization:");
  for (let i = 1; i <= 6; i++) {
    console.log(`  Call ${i} (num, num):`, v8.runAdd(i, i + 1));
  }
  console.log(`  Call 7 (str, num):`, v8.runAdd("7", 8));

  console.log("\nInline Cache Transitions:");
  console.log(" ", v8.readPropX({ x: 1, y: 2 }));
  console.log(" ", v8.readPropX({ x: 10, y: 20 }));
  console.log(" ", v8.readPropX({ y: 20, x: 10 }));
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. JS Fundamentals & Execution Context (See 1.01-javascript-fundamentals.js)
//   2. Hoisting & Temporal Dead Zone      (See 1.11-hoisting.js & 1.12-temporal-dead-zone.js)
//   3. Critical Rendering Path            (See 3.02-critical-rendering-path.js)
//   4. Browser DevTools Memory Profiler   (See 3.15-browser-devtools-skills.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: Why doesn't V8 compile 100% of your JavaScript to TurboFan machine code
//     immediately upon download?
//     -> Full optimizing compilation upfront would stall startup; Ignition runs
//        bytecode fast right away and profiles which hot functions deserve JIT.
//
// Q2: Why do `{ a: 1, b: 2 }` and `{ b: 2, a: 1 }` create different Hidden Classes?
//     -> Hidden Classes (Shapes) depend on property names AND insertion order.
//
// Q3: What happens if a TurboFan-compiled numeric `add(a, b)` receives a string?
//     -> Type guard fails -> Deoptimization (bailout) back to Ignition bytecode.
//
// Q4: What is a "Detached DOM Node" memory leak?
//     -> A DOM element removed from the document tree that is still reachable
//        from JS variables, closures, or unremoved listeners, blocking GC.
//
// Q5 (Coding Challenge): Write `classifyIC(shapesSeenCount)` returning
//     `"Uninitialized"`, `"Monomorphic"`, `"Polymorphic"`, or `"Megamorphic"`.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  function classifyIC(shapesSeenCount) {
    if (shapesSeenCount <= 0) return "Uninitialized";
    if (shapesSeenCount === 1) return "Monomorphic";
    if (shapesSeenCount <= 4) return "Polymorphic";
    return "Megamorphic";
  }

  console.log([0, 1, 3, 6].map((n) => `${n} shapes -> ${classifyIC(n)}`));
}
