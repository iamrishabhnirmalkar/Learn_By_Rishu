/**
 * @fileoverview 3.07 JavaScript Parsing and Execution
 * @topic 3.7 JavaScript Parsing and Execution
 * @summary Explains the V8 JS compilation pipeline (Scanner -> Parser/AST ->
 *          Ignition Bytecode -> Maglev/TurboFan JIT -> Deopt), Eager vs Lazy
 *          parsing, Hidden Classes & Inline Caches, Execution Context, and GC.
 */

"use strict";

/* ============================================================================
 * Q1. Describe the V8 JavaScript parsing and execution pipeline.
 * ============================================================================
 * Answer:
 * JavaScript is NOT purely "interpreted"—modern engines use multi-tier JIT
 * (Just-In-Time) compilation:
 *
 * 1. Network/Byte Stream -> Scanner (Lexer):
 *    Breaks UTF-8/UTF-16 characters into tokens (`function`, `const`, `{`).
 * 2. Parser -> Abstract Syntax Tree (AST):
 *    Checks syntax and builds an AST + Scope tree.
 * 3. Ignition (Bytecode Interpreter):
 *    Compiles AST into compact bytecode and runs it immediately for fast startup,
 *    while collecting Type Feedback (what types arguments/objects actually have).
 * 4. Sparkplug / Maglev / TurboFan (Optimizing JIT Compilers):
 *    "Hot" functions (called repeatedly with consistent types) are compiled to
 *    optimized machine code (CPU instructions).
 * 5. Deoptimization (Bailout):
 *    If an assumption breaks (e.g., `add(a, b)` previously saw numbers and
 *    suddenly receives a string), TurboFan bails out back to Ignition bytecode!
 */

/* ============================================================================
 * Q2. What is Eager Parsing vs Lazy Parsing (Pre-parsing)?
 * ============================================================================
 * Answer:
 * Parsing JS upfront is expensive (~1MB JS can take 100ms+ on low-end mobile).
 * - Eager Parsing: Full AST + scope resolution for top-level code executed
 *   immediately.
 * - Lazy Parsing (Pre-parser): Functions not invoked right away are only
 *   lightly syntax-checked (skipping full AST & bytecode generation) until
 *   they are actually called.
 * - Why IIFEs (`(function(){...})()`) matter: Wrapping a function in parens
 *   hints to V8 to parse it eagerly right away instead of pre-parsing and then
 *   re-parsing milliseconds later!
 */

/* ============================================================================
 * Q3. What are Hidden Classes (Shapes/Maps) and Inline Caches (ICs)?
 * ============================================================================
 * Answer:
 * JS objects are dynamic dictionaries, but hash-table lookups on every `obj.x`
 * would be too slow. V8 assigns each object a Hidden Class (Shape/Map) that
 * tracks property offsets in memory:
 *
 * - Good (Monomorphic): Always construct objects with the same property names
 *   in the exact same order (e.g., via `class Point` or consistent object
 *   literals). Inline Cache remembers the exact memory offset -> O(1) read!
 * - Bad (Polymorphic / Megamorphic): Adding properties conditionally in
 *   different orders, or using `delete obj.prop` (which can revert an object to
 *   slow dictionary mode). Prefer `obj.prop = undefined` over `delete`.
 */

/* ============================================================================
 * Q4. What happens in an Execution Context (Creation Phase vs Execution Phase)?
 * ============================================================================
 * Answer:
 * When the JS engine runs global code or invokes a function, it pushes an
 * Execution Context onto the Call Stack:
 * 1. Creation Phase:
 *    - Creates LexicalEnvironment & VariableEnvironment.
 *    - Hoists `function` declarations (with definition), `var` (initialized to
 *      `undefined`), and `let`/`const`/`class` (uninitialized -> TDZ).
 *    - Determines `this` binding and outer lexical reference (closure scope).
 * 2. Execution Phase:
 *    - Executes statements line-by-line, assigns values, allocates objects on
 *      the Memory Heap, and pushes nested calls onto the Call Stack.
 */

/* ============================================================================
 * Q5. How does V8 Garbage Collection work, and what are common browser memory leaks?
 * ============================================================================
 * Answer:
 * V8 uses a Generational Garbage Collector (Orinoco) based on the Generational
 * Hypothesis ("most objects die young"):
 * - Young Generation (New Space): Small, divided into From-Space and To-Space.
 *   Uses fast Scavenger (Cheney's copying algorithm) to evacuate live objects.
 * - Old Generation (Old Space): Objects surviving multiple scavenges are
 *   promoted here; collected less often via concurrent Mark-Sweep-Compact.
 *
 * Top Browser Memory Leaks:
 * 1. Detached DOM nodes still referenced by JS variables or closures.
 * 2. Forgotten `setInterval` / `addEventListener` on long-lived targets (`window`).
 * 3. Unbounded caches (`Map` / arrays) instead of `WeakMap` / LRU eviction.
 * 4. Accidental globals or closures capturing huge unused outer-scope objects.
 */

// ============================================================================
// Runnable Simulation: Hidden Class Transitions & JIT Deoptimization Demo
// ============================================================================

class HiddenClassRegistry {
  constructor() {
    this.shapes = new Map(); // signature -> shapeId
    this.nextShapeId = 1;
  }

  getShape(keys) {
    const sig = keys.join("|");
    if (!this.shapes.has(sig)) {
      this.shapes.set(sig, `Shape#${this.nextShapeId++}(${sig || "empty"})`);
    }
    return this.shapes.get(sig);
  }
}

function demonstrateHiddenClasses() {
  const registry = new HiddenClassRegistry();

  // Consistent order -> shares 1 shape (Monomorphic IC!)
  const p1Keys = ["x", "y"];
  const p2Keys = ["x", "y"];

  // Inconsistent order -> creates a DIFFERENT shape (Polymorphic IC!)
  const p3Keys = ["y", "x"];

  return {
    p1Shape: registry.getShape(p1Keys),
    p2Shape: registry.getShape(p2Keys),
    p3Shape: registry.getShape(p3Keys),
    totalShapesCreated: registry.shapes.size,
  };
}

/**
 * Simulates Ignition collecting type feedback and TurboFan optimizing/bailing out.
 */
class MiniJitSimulator {
  constructor() {
    this.calls = 0;
    this.observedType = null;
    this.tier = "Ignition(Bytecode)";
    this.deoptCount = 0;
  }

  runAdd(a, b) {
    this.calls++;
    const pairType = `${typeof a}+${typeof b}`;

    if (this.observedType === null) {
      this.observedType = pairType;
    } else if (this.observedType !== pairType && this.tier === "TurboFan(MachineCode)") {
      // Type assumption violated -> Bailout / Deoptimize!
      this.tier = "Ignition(Deoptimized)";
      this.deoptCount++;
      this.observedType = "mixed";
    }

    if (this.calls >= 5 && this.observedType === "number+number") {
      this.tier = "TurboFan(MachineCode)";
    }

    return { result: a + b, tier: this.tier, deoptCount: this.deoptCount };
  }
}

function runDemo() {
  console.log("=== 3.07 JavaScript Parsing & Execution Demo ===");
  console.log("Hidden Class Sharing:", demonstrateHiddenClasses());

  const jit = new MiniJitSimulator();
  console.log("\nJIT Warmup & Deoptimization Trace:");
  for (let i = 1; i <= 6; i++) {
    console.log(`  Call ${i} (number, number):`, jit.runAdd(i, i + 1));
  }
  console.log(`  Call 7 (string, number):`, jit.runAdd("7", 8));
}

runDemo();
