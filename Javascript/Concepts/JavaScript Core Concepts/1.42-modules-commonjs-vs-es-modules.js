/**
 * @Topic 1.42 Modules: CommonJS vs ES Modules
 * @Summary Comparing CJS (`require`/`module.exports`) vs ESM (`import`/`export`):
 *   sync vs async loading, value copy vs live bindings, tree-shaking, and `this`.
 *
 * NOTE: ESM `import`/`export` syntax examples are placed inside comments so this
 * file runs cleanly under default Node CommonJS without a SyntaxError.
 */

console.log("=== 1.42 Modules: CommonJS vs ES Modules ===");

// -----------------------------------------------------------------------------
// Q1: What are the key differences between CommonJS (CJS) and ES Modules (ESM)?
// Answer:
// 1. Syntax:
//    - CJS: `const x = require("./mod")` / `module.exports = ...`
//    - ESM: `import x from "./mod.js"` / `export default ...` or `export { x }`
// 2. Loading & Resolution:
//    - CJS loads SYNCHRONOUSLY at RUNTIME (can put `require()` inside `if`).
//    - ESM static `import`/`export` are parsed ASYNCHRONOUSLY at COMPILE/LINK time
//      and must sit at top level (use `import("./mod.js")` for dynamic loading).
// 3. Bindings:
//    - CJS exports a COPY of primitive values (or reference to exported object).
//    - ESM exports LIVE, read-only bindings to the exporting module's variables!
// 4. Tree-Shaking:
//    - Static ESM structure lets bundlers (Vite/Webpack/Rollup) eliminate unused
//      exports (dead code elimination). CJS is dynamic, making tree-shaking hard.
// 5. Top-level `this` & Strict Mode:
//    - CJS top-level `this === module.exports`; sloppy mode by default.
//    - ESM top-level `this === undefined`; ALWAYS `"use strict"` + supports
//      top-level `await`.
// -----------------------------------------------------------------------------
console.log("Q1 CJS top-level this === exports:", this === exports); // true in CommonJS!
console.log("Q1 CJS __filename available:", typeof __filename === "string"); // true (not in ESM!)

// -----------------------------------------------------------------------------
// Q2: Show ESM syntax vs CommonJS syntax side-by-side.
// Answer (ESM shown in comments for CJS runtime compatibility):
//
//   // --- ES Module (math.mjs or "type": "module") ---
//   export const PI = 3.14;                 // Named export
//   export function add(a, b) { return a + b; }
//   export default class Calculator {}      // Default export (max 1 per file)
//
//   // --- Importing in ESM ---
//   import Calculator, { PI, add as sum } from "./math.mjs";
//   import * as MathModule from "./math.mjs";
//   const lazy = await import("./heavy.mjs"); // Dynamic import -> returns Promise
//
//   // --- CommonJS equivalent ---
//   const { PI, add } = require("./math");
// -----------------------------------------------------------------------------
// Simulated CommonJS module wrapper behavior (Node wraps every CJS file in a function):
function simulateCjsModule(fn) {
  const mod = { exports: {} };
  fn(mod.exports, mod);
  return mod.exports;
}

const mathCjs = simulateCjsModule((exportsObj, moduleObj) => {
  const PI = 3.14159;
  const add = (a, b) => a + b;
  moduleObj.exports = { PI, add };
});
console.log("Q2 simulated CJS export:", mathCjs.add(2, 3), mathCjs.PI);

// -----------------------------------------------------------------------------
// Q3: What is the classic `exports` vs `module.exports` gotcha in CommonJS?
// Answer:
// - Node starts with `exports = module.exports = {}` (both point to the same
//   object), and `require()` ALWAYS returns `module.exports`.
// - If you do `exports = function() {}`, you only reassign the local parameter
//   `exports` — `module.exports` remains `{}`!
// - Always reassign `module.exports = ...` when exporting a single function/class,
//   or attach properties `exports.foo = ...`.
// -----------------------------------------------------------------------------
const brokenExport = simulateCjsModule((exportsObj /*, moduleObj */) => {
  exportsObj = function hello() {
    return "lost!";
  };
  void exportsObj;
});
console.log("Q3 reassigning `exports` alone returns:", brokenExport); // {}

// -----------------------------------------------------------------------------
// Q4: What does "ESM has live bindings while CJS copies values" mean?
// Answer:
// - In CJS: `let count = 0; module.exports = { count, inc: () => count++ }`.
//   After calling `inc()`, destructuring `{ count }` on the importer still sees
//   `0` because `count` was copied as a primitive property value at export time.
// - In ESM: `export let count = 0; export function inc() { count++; }`.
//   The importer's `count` binding reads directly from the exporting module's
//   live memory slot, so it immediately sees `1`!
// -----------------------------------------------------------------------------
const cjsCounter = simulateCjsModule((_, mod) => {
  let count = 0;
  mod.exports = {
    count, // Copied primitive value (0)
    inc() {
      count++;
    },
    getCount() {
      return count;
    },
  };
});

cjsCounter.inc();
console.log("Q4 CJS copied property:", cjsCounter.count, "| live closure getter:", cjsCounter.getCount()); // 0 | 1

// -----------------------------------------------------------------------------
// Q5: How does Node.js decide whether a `.js` file is CommonJS or ESM, and how
//     do CJS and ESM interoperate?
// Answer:
// - File extension `.mjs` = always ESM; `.cjs` = always CommonJS.
// - For `.js`, Node checks the nearest `package.json`: `"type": "module"` makes
//   `.js` ESM; `"type": "commonjs"` (or omitted) makes `.js` CommonJS.
// - Interop:
//   - ESM CAN `import` CJS modules (CJS `module.exports` becomes default export).
//   - CJS can load ESM asynchronously via dynamic `import("./esm.mjs")`, and
//     modern Node (v22.12+ / v24) also supports `require()` on synchronous ESM
//     graphs (without top-level `await`).
// -----------------------------------------------------------------------------
console.log("Q5 dynamic import() is available in CJS too:", typeof (() => import("node:path"))); // "function"
