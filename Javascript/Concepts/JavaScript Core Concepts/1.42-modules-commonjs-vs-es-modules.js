/**
 * ============================================================================
 * 1.42 Modules: CommonJS vs ES Modules — Complete Deep Explanation
 * ============================================================================
 *
 * JavaScript originally had NO built-in module system — scripts shared one
 * global scope. Node.js popularized CommonJS (`require` / `module.exports`),
 * while ECMAScript later standardized ES Modules (`import` / `export`).
 * Understanding their deep architectural differences prevents broken exports,
 * circular-dependency surprises, and bundler bloat.
 *
 * NOTE: Because this repository runs `.js` files as CommonJS by default, all
 * ESM `import`/`export` syntax examples are placed inside comments so `node`
 * executes this file cleanly without a `SyntaxError`.
 *
 * We will break this topic into 6 core concepts:
 *   1. CJS vs ESM Overview: Syntax, Loading Phase, Tree-Shaking, `this`, & Strict Mode
 *   2. CommonJS Internals: Node's Module Wrapper Function & Caching
 *   3. Classic Gotcha: `exports` vs `module.exports` Reference Reassignment
 *   4. Value Copy (CJS) vs Live Read-Only Bindings (ESM)
 *   5. ESM Static Analysis, Tree-Shaking, & Dynamic `import()`
 *   6. Node.js Resolution Rules (`.mjs`, `.cjs`, `package.json`) & Interop
 *
 * Followed by:
 *   7. Putting Everything Together
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.42-modules-commonjs-vs-es-modules.js
 */

// ============================================================================
// CONCEPT 1: CJS vs ESM — Core Architectural Comparison
// ============================================================================
//   +---------------------+--------------------------+----------------------------+
//   | Dimension           | CommonJS (CJS)           | ES Modules (ESM)           |
//   +---------------------+--------------------------+----------------------------+
//   | Syntax              | `require` / `module.exports` | `import` / `export`    |
//   | Resolution timing   | Synchronous, at RUNTIME  | Static parse + ASYNC link  |
//   | Conditional import? | Yes (`if (ok) require()`) | Static no; use `import()`  |
//   | Export semantics    | Copies primitive values  | LIVE read-only bindings    |
//   | Tree-shaking        | Hard (dynamic runtime)   | Native (static graph)      |
//   | Top-level `this`    | `module.exports` (`{}`)  | `undefined`                |
//   | Strict mode         | Sloppy unless `"use strict"` | ALWAYS strict mode     |
//   | Top-level `await`   | No                       | Yes!                       |
//   | `__filename`/`__dirname` | Available           | Use `import.meta.url`      |
//   +---------------------+--------------------------+----------------------------+

console.log("=== CONCEPT 1: CommonJS Runtime Environment Checks ===");
{
  // In a CommonJS file, top-level `this` equals `module.exports` (and `exports`)
  // Note: Inside a block `{}` `this` is still the module's `this`!
  console.log("CJS top-level this === exports:", this === exports); // true in CJS
  console.log("CJS has __filename?           ", typeof __filename === "string"); // true
  console.log("CJS has __dirname?            ", typeof __dirname === "string"); // true
}

// ============================================================================
// CONCEPT 2: CommonJS Internals — The Module Wrapper Function & Caching
// ============================================================================
// Why aren't top-level `const x = 10` variables in Node.js global?
// Because before executing any CommonJS file, Node wraps your entire file inside
// a function:
//
//   (function (exports, require, module, __filename, __dirname) {
//     // ... your CommonJS file code runs here!
//   });
//
// Also: Node CACHES every loaded module in `require.cache` by resolved filename.
// Calling `require("./db")` in 10 different files executes `db.js` ONLY ONCE
// and returns the exact same cached `module.exports` object (singleton behavior!).

console.log("\n=== CONCEPT 2: Simulated CJS Wrapper & Module Caching ===");
{
  function createModuleLoader() {
    const cache = new Map();
    return function fakeRequire(name, factory) {
      if (cache.has(name)) {
        console.log(`  [cache hit] ${name}`);
        return cache.get(name).exports;
      }
      const mod = { exports: {} };
      console.log(`  [executing] ${name}`);
      factory(mod.exports, fakeRequire, mod);
      cache.set(name, mod);
      return mod.exports;
    };
  }

  const fakeRequire = createModuleLoader();
  const loadCounter = (exportsObj, _req, mod) => {
    mod.exports = { createdAt: Math.random() };
  };

  const first = fakeRequire("./config", loadCounter);
  const second = fakeRequire("./config", loadCounter);
  console.log("Same cached object returned?", first === second); // true!
}

// ============================================================================
// CONCEPT 3: The Classic `exports` vs `module.exports` Gotcha
// ============================================================================
// Initially, Node passes `exports` as a shorthand reference pointing to the
// exact same object as `module.exports`:
//
//   exports --------+
//                   +---> { }  <--- `require()` ALWAYS returns `module.exports`!
//   module.exports -+
//
// Case A (Safe): `exports.add = (a, b) => a + b;`
//   Mutates the shared `{}` object, so `module.exports` now has `.add`.
//
// Case B (BUG!): `exports = function add(a, b) { return a + b; };`
//   Reassigning the local parameter `exports` BREAKS the link!
//   `exports` points to `add`, while `module.exports` STILL points to `{}`!
//   Importers receive `{}`!
//
// Rule: Whenever exporting a single function/class/value, ALWAYS assign to
// `module.exports = ...`!

console.log("\n=== CONCEPT 3: exports vs module.exports Bug ===");
{
  function runWrapper(fn) {
    const mod = { exports: {} };
    fn(mod.exports, mod);
    return mod.exports;
  }

  const broken = runWrapper((exportsParam, _moduleParam) => {
    // Reassigning `exportsParam` does NOT change `moduleParam.exports`!
    exportsParam = () => "lost function";
    void exportsParam;
  });

  const fixed = runWrapper((_exportsParam, moduleParam) => {
    moduleParam.exports = () => "exported properly!";
  });

  console.log("Broken `exports = fn` result   :", broken); // {}
  console.log("Fixed `module.exports = fn`    :", fixed()); // "exported properly!"
}

// ============================================================================
// CONCEPT 4: Value Copy (CJS) vs Live Bindings (ESM)
// ============================================================================
// In CommonJS:
//   `let count = 0; module.exports = { count, inc() { count++; } };`
//   Exporting `count` copies the primitive value `0` onto `module.exports.count`.
//   Calling `inc()` increments the private closure variable `count` to `1`,
//   but `mod.count` on the importer STILL reads `0`!
//
// In ES Modules (commented syntax):
//   // counter.mjs
//   // export let count = 0;
//   // export function inc() { count++; }
//   //
//   // main.mjs
//   // import { count, inc } from "./counter.mjs";
//   // console.log(count); // 0
//   // inc();
//   // console.log(count); // 1! (LIVE read-only binding to counter.mjs's slot!)
//
// Note: Importers CANNOT reassign an ESM import (`count = 5` throws `TypeError`)
// because the binding is read-only from outside!

console.log("\n=== CONCEPT 4: CJS Value Copy vs Closure Getter ===");
{
  const mod = { exports: {} };
  (() => {
    let count = 0;
    mod.exports = {
      count, // frozen snapshot `0` at export time!
      inc() {
        count++;
      },
      getCount() {
        return count;
      },
    };
  })();

  mod.exports.inc();
  console.log("CJS exported `count` prop :", mod.exports.count); // 0 (stale copy!)
  console.log("CJS getter `getCount()`   :", mod.exports.getCount()); // 1
}

// ============================================================================
// CONCEPT 5: ESM Syntax, Tree-Shaking, & Dynamic `import()`
// ============================================================================
// ES Module Syntax Reference (shown in comments for CJS compatibility):
//
//   // --- Exporting (math.mjs) ---
//   export const PI = 3.14159;                  // Named export
//   export function add(a, b) { return a + b; } // Named export
//   export default class Calculator {}          // Default export (max 1/file)
//
//   // --- Importing (app.mjs) ---
//   import Calculator, { PI, add as sum } from "./math.mjs";
//   import * as MathNS from "./math.mjs";       // Namespace object
//   export { PI } from "./math.mjs";            // Re-export barrel
//
//   // --- Dynamic Import (works in BOTH ESM and CJS!) ---
//   const { readFile } = await import("node:fs/promises");
//
// Why ESM enables Tree-Shaking (Dead Code Elimination):
//   Static `import`/`export` declarations MUST sit at top level with string-literal
//   specifiers. Bundlers (Vite, Rollup, Webpack, esbuild) analyze the entire
//   dependency graph BEFORE running code and drop unused named exports safely.
//   In CJS, `require(dynamicPath)` can run inside `if` statements or loops,
//   making static elimination unreliable.

console.log("\n=== CONCEPT 5: Dynamic import() Works in CJS Too ===");
{
  // Dynamic `import()` returns a Promise and is valid inside CommonJS!
  import("node:path").then((pathMod) => {
    console.log(
      "[CONCEPT 5 Async] Dynamic import('node:path').basename:",
      pathMod.basename("/a/b/demo.js")
    );
  });
}

// ============================================================================
// CONCEPT 6: Node.js Module Resolution & CJS <-> ESM Interop
// ============================================================================
// How Node.js decides whether a file is CJS or ESM:
//   1. `.mjs` extension -> ALWAYS ESM.
//   2. `.cjs` extension -> ALWAYS CommonJS.
//   3. `.js` extension  -> Checks nearest parent `package.json`:
//        `"type": "module"` -> ESM
//        `"type": "commonjs"` (or missing `"type"`) -> CommonJS
//
// Interop Rules:
//   - ESM -> CJS: Works natively (`import pkg from "./legacy.cjs"` gives `module.exports`).
//   - CJS -> ESM: Always works via async `await import("./mod.mjs")`.
//     (Modern Node v22.12+ / v24 also supports `require()` on synchronous ESM
//     graphs that do NOT contain top-level `await`!)

console.log("\n=== CONCEPT 6: Node Module Format Check ===");
{
  console.log("Node version:", process.version);
  console.log("`module` object exists (CJS)?", typeof module === "object" && module !== null);
  console.log("`require.resolve` available? ", typeof require.resolve === "function");
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Simulating a mini plugin loader that enforces CJS singleton caching and
// detects the broken `exports = ...` mistake automatically.
//
// Concept Summary Table:
//   +-----------------------+------------------------+-------------------------+
//   | Feature               | CommonJS (CJS)         | ES Modules (ESM)        |
//   +-----------------------+------------------------+-------------------------+
//   | Load & Parse          | Dynamic runtime sync   | Static parse + async    |
//   | Exported Values       | Value copies           | Live read-only bindings |
//   | Top-level `this`      | `module.exports`       | `undefined`             |
//   | Tree-Shaking          | Limited                | Native & reliable       |
//   | Async loading         | `import()` supported   | `import()` + top `await`|
//   +-----------------------+------------------------+-------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  function loadCjsModule(fn) {
    const initialExports = {};
    const mod = { exports: initialExports };
    fn(mod.exports, mod);
    const hasKeys = Object.keys(mod.exports).length > 0;
    const reassignedExports = mod.exports !== initialExports;
    return {
      exported: mod.exports,
      looksEmpty: !reassignedExports && !hasKeys,
    };
  }

  const goodMod = loadCjsModule((exp) => {
    exp.greet = (name) => `Hello, ${name}`;
  });
  const emptyMistake = loadCjsModule((exp) => {
    exp = { greet: () => "lost" };
    void exp;
  });

  console.log("Good module :", goodMod.exported.greet("Rishu"), "| empty?", goodMod.looksEmpty);
  console.log("Empty mistake:", emptyMistake);
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Scope (Global, Function, Block) (See 1.08-scope-global-function-block.js)
//   2. IIFE (Pre-Module Isolation)     (See 1.22-iife.js)
//   3. The `this` Keyword              (See 1.20-the-this-keyword.js)
//   4. ES6+ Features Cheat Sheet       (See 1.41-es6-plus-features-cheat-sheet.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: What is top-level `this` in a CommonJS file vs an ES Module?
//     -> `module.exports` in CommonJS; `undefined` in ESM.
//
// Q2: Why does `exports = myFunction;` fail to export `myFunction` in Node CJS?
//     -> `require()` returns `module.exports`, not the local parameter `exports`.
//        Reassigning `exports` breaks its reference to `module.exports`.
//
// Q3: If an ESM module exports `export let n = 1; export function inc() { n++; }`,
//     what does the importer see after calling `inc()`?
//     -> `2` (ESM exports live, read-only bindings).
//
// Q4: Why can bundlers tree-shake ESM much better than CommonJS?
//     -> ESM `import`/`export` are static top-level declarations known at parse
//        time, whereas CJS `require()` is dynamic runtime code.
//
// Q5: How does Node.js treat `.mjs` vs `.cjs` regardless of `package.json`?
//     -> `.mjs` is always ESM; `.cjs` is always CommonJS.
//
// Q6 (Coding): Write a `detectModuleFormat(filename, pkgType)` helper returning
//     `"esm"` or `"commonjs"`.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  function detectModuleFormat(filename, pkgType = "commonjs") {
    if (filename.endsWith(".mjs")) return "esm";
    if (filename.endsWith(".cjs")) return "commonjs";
    if (filename.endsWith(".js")) return pkgType === "module" ? "esm" : "commonjs";
    return "unknown";
  }

  console.log("Q6 index.mjs :", detectModuleFormat("index.mjs", "commonjs")); // "esm"
  console.log("Q6 app.cjs   :", detectModuleFormat("app.cjs", "module")); // "commonjs"
  console.log("Q6 index.js  :", detectModuleFormat("index.js", "module")); // "esm"
}
