/**
 * ============================================================================
 * 1.8 Scope: Global, Function, and Block — Complete Deep Explanation
 * ============================================================================
 *
 * Scope defines the visibility boundaries of variables, functions, and classes
 * in your code. Knowing exact scope rules prevents name collisions, memory
 * leaks, and `var` leakage bugs.
 *
 * We will break this topic into 6 core concepts:
 *   1. What Scope Is (Visibility Boundaries & Lifetime)
 *   2. Global Scope vs Module Scope (`window`, `globalThis`, CommonJS Wrapper)
 *   3. Function Scope (Parameters, Local Bindings, `var` Containment)
 *   4. Block Scope (`{ ... }`, `if`, `for`, `let`, `const`, `class`)
 *   5. Tricky Scope Boundaries (`switch` Single Block, `try/catch`, Block Functions)
 *   6. Accidental Globals & Encapsulation Best Practices
 *
 * Followed by:
 *   7. Putting Everything Together
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.08-scope-global-function-block.js
 */

// ============================================================================
// CONCEPT 1: What Scope Is
// ============================================================================
// Scope is the set of rules that determines **where** an identifier (variable or
// function name) can be accessed.
//
// Why does scope exist?
//   1. **Collision prevention**: Two functions can both use `let index = 0`
//      without overwriting each other.
//   2. **Information hiding / encapsulation**: Internal helpers stay private.
//   3. **Memory reclamation**: When a function/block finishes and nothing
//      closes over its bindings, the Garbage Collector frees its memory.
//
// Three Primary Scopes in JavaScript (+ Module Scope):
//   Global / Module Scope  -->  Function Scope  -->  Block Scope
//   (Outer scopes CANNOT reach into inner scopes; inner scopes CAN read outer.)

console.log("=== CONCEPT 1: Scope Hierarchy ===");
{
  const appLevel = "App";
  function outer() {
    const fnLevel = "Function";
    if (true) {
      const blockLevel = "Block";
      console.log("Inner block sees all:", appLevel, "->", fnLevel, "->", blockLevel);
    }
    // `blockLevel` is unreachable here
  }
  outer();
}

// ============================================================================
// CONCEPT 2: Global Scope vs Module Scope (`globalThis`)
// ============================================================================
// A variable in Global Scope is accessible from anywhere in the program.
// However, "top-level of a file" does NOT always mean "Global Scope"!
//
//   +---------------------------+-----------------------+--------------------+
//   | Environment               | Top-level `var x = 1` | Top-level `let y=2`|
//   +---------------------------+-----------------------+--------------------+
//   | Browser Classic <script>  | Global + `window.x`   | Script scope (no   |
//   |                           |                       | `window.y`!)       |
//   | ES Module (`type="module"`) | Module-scoped       | Module-scoped      |
//   | Node.js CommonJS (`.js`)  | Module-scoped (wrapped| Module-scoped      |
//   |                           | in module function!)  |                    |
//   +---------------------------+-----------------------+--------------------+
//
// Modern cross-environment global object: `globalThis`
//   - Browser -> `window`
//   - Web Worker -> `self`
//   - Node.js -> `global`
//   `globalThis` works uniformly in all of them.

console.log("\n=== CONCEPT 2: Global Object (`globalThis`) vs Node CJS Module ===");
{
  var fileTopVar = "Module-scoped in Node CJS";
  console.log("globalThis.fileTopVar:", globalThis.fileTopVar); // undefined in CJS!

  globalThis.__demoGlobal = "Explicitly attached to globalThis";
  console.log("globalThis.__demoGlobal:", globalThis.__demoGlobal);
  delete globalThis.__demoGlobal; // Clean up!
}

// ============================================================================
// CONCEPT 3: Function Scope
// ============================================================================
// Every `function` declaration, `function` expression, and arrow function
// creates its own Function Scope upon invocation.
//   - Parameters, `var`, `let`, `const`, and nested functions declared inside
//     are completely invisible outside that function.
//   - `var` ignores `{ }` blocks (`if`, `for`, `while`), stopping ONLY at the
//     enclosing function boundary.

console.log("\n=== CONCEPT 3: Function Scope & var Containment ===");
{
  function calculateBonus(salary) {
    if (salary > 50000) {
      var tier = "Senior"; // Leaks to function scope `calculateBonus`
      let bonusRate = 0.2; // Stays inside `if` block
      console.log("Inside if:", { tier, bonusRate });
    }
    console.log("Outside if, inside function, tier is:", tier); // "Senior"
  }

  calculateBonus(80000);
  // `tier` is NOT accessible outside `calculateBonus`!
}

// ============================================================================
// CONCEPT 4: Block Scope
// ============================================================================
// A block is any pair of curly braces `{ ... }` (in `if`, `else`, `for`,
// `while`, `try`, `catch`, or standalone `{ }`).
//   - `let`, `const`, and `class` are block-scoped.
//   - Note: An object literal `const obj = { a: 1 }` uses `{ }`, which is NOT
//     a block scope — context decides whether `{ }` is a block or object!
//   - Standalone `{ ... }` blocks are super handy in scripts/files to isolate
//     variables (just like every concept section in this file!).

console.log("\n=== CONCEPT 4: Block Scope Isolation ===");
{
  const sharedName = "outer";
  {
    const sharedName = "block-1";
    console.log("Inside block 1:", sharedName);
  }
  {
    const sharedName = "block-2";
    console.log("Inside block 2:", sharedName);
  }
  console.log("Back outside  :", sharedName);
}

// ============================================================================
// CONCEPT 5: Tricky Scope Boundaries (`switch`, `try/catch`, Block Functions)
// ============================================================================
// 5.1 `switch` Shares ONE Block Across All `case` Clauses!
//   `switch (x) { case 1: let a = 1; case 2: let a = 2; }` -> `SyntaxError`!
//   Fix: Wrap each `case` body in `{ ... }` if declaring `let`/`const`!
//
// 5.2 `try / catch (err)` Parameter Scope:
//   The `err` parameter in `catch (err)` creates its own block-like scope
//   visible only inside the `catch` block (shadowing any outer `err`).
//
// 5.3 Function Declarations Inside Blocks (Strict vs Sloppy):
//   - In `"use strict"` mode: `if (true) { function f() {} }` is block-scoped.
//   - In sloppy mode: legacy Annex B web-compat rules behave inconsistently!
//   Best practice: use `const f = () => {}` inside blocks.

console.log("\n=== CONCEPT 5: Switch, Try/Catch, and Block Functions ===");
{
  function routeCommand(cmd) {
    switch (cmd) {
      case "START": {
        const msg = "Starting service";
        return msg;
      }
      case "STOP": {
        const msg = "Stopping service"; // Safe because of `{ }`!
        return msg;
      }
      default:
        return "Unknown";
    }
  }
  console.log("Braced switch:", routeCommand("START"), "|", routeCommand("STOP"));

  try {
    new Function("switch(1){ case 1: let x=1; break; case 2: let x=2; }");
  } catch (err) {
    console.log("Unbraced switch duplicate let:", err.name, "-", err.message);
  }

  const err = "outer-error";
  try {
    throw new Error("inner-failure");
  } catch (err) {
    console.log("Inside catch, err:", err.message);
  }
  console.log("Outside catch, err:", err);

  // Strict mode block-scoped function
  (function () {
    "use strict";
    if (true) {
      function blockOnly() {
        return "strict block fn";
      }
      console.log("Inside strict block:", blockOnly());
    }
    console.log("Outside strict block, typeof blockOnly:", typeof blockOnly); // "undefined"
  })();
}

// ============================================================================
// CONCEPT 6: Accidental Globals & Strict Mode Protection
// ============================================================================
// In sloppy (non-strict) mode, assigning to an undeclared variable (`leak = 10`)
// silently creates a property on `globalThis`! That causes catastrophic bugs
// across unrelated modules.
// Always use `"use strict"` (or ES Modules, which are strict by default) so
// assigning to an undeclared variable immediately throws `ReferenceError`.

console.log("\n=== CONCEPT 6: Strict Mode Blocks Accidental Globals ===");
{
  (function () {
    "use strict";
    try {
      accidentalGlobal = 42; // eslint-disable-line no-undef
    } catch (err) {
      console.log("Strict mode prevented accidental global:", err.name, "-", err.message);
    }
  })();
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Let's build an isolated Rate-Limiter / Counter factory that uses:
//   - Function scope for private state (`hits`, `limit`)
//   - Block scope inside `switch` and `if` for localized temporary helpers
//   - Zero global namespace pollution
//
// Concept Map:
//   +-------------------------------+----------------------------------------+
//   | Code Element                  | Scope Concept Applied                  |
//   +-------------------------------+----------------------------------------+
//   | `createRateLimiter(limit)`    | Function scope hides `hits` state      |
//   | `case "CHECK": { ... }`       | Explicit `{}` block in `switch` cases  |
//   | `if (...) { const remaining }` | Block-scoped helper calculation        |
//   +-------------------------------+----------------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  function createRateLimiter(limit) {
    let hits = 0; // Private to function scope

    return function dispatch(action) {
      switch (action) {
        case "HIT": {
          if (hits >= limit) {
            const msg = `Blocked (limit ${limit} reached)`;
            return { allowed: false, msg };
          }
          hits += 1;
          const remaining = limit - hits;
          return { allowed: true, remaining };
        }
        case "RESET": {
          hits = 0;
          return { reset: true, hits };
        }
        default:
          return { hits, limit };
      }
    };
  }

  const apiLimiter = createRateLimiter(2);
  console.log("Hit 1:", apiLimiter("HIT"));
  console.log("Hit 2:", apiLimiter("HIT"));
  console.log("Hit 3:", apiLimiter("HIT"));
  console.log("Reset:", apiLimiter("RESET"));
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. var, let, and const             (See 1.02-var-let-and-const.js)
//   2. Lexical Scope                   (See 1.09-lexical-scope.js)
//   3. Scope Chain                     (See 1.10-scope-chain.js)
//   4. Hoisting                        (See 1.11-hoisting.js)
//   5. Closures                        (See 1.13-closures.js)
//   6. CommonJS vs ES Modules          (See 1.42-modules-commonjs-vs-es-modules.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: Why does `var x = 1` at the top of a Node.js CommonJS file NOT create
//     `globalThis.x`?
//     -> Node wraps CommonJS files in a module function, making top-level `var`
//        function-scoped to that module.
//
// Q2: Why does `switch (v) { case 1: const a = 1; case 2: const a = 2; }` fail?
//     -> All `case` branches share one single `switch` block scope.
//
// Q3: In `"use strict"` mode, what happens if you execute `foo = 123` without
//     declaring `foo`?
//     -> Throws `ReferenceError` (instead of creating an accidental global).
//
// Q4: Inside `try { throw "err"; } catch (e) {}`, can you access `e` after the
//     `catch` block?
//     -> No, `e` is scoped strictly to the `catch` block.
//
// Q5: Write a clean scoped counter module without touching `globalThis`.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  function makeScopedCounter(start = 0) {
    let count = start;
    return {
      inc: () => ++count,
      dec: () => --count,
      get: () => count,
    };
  }

  const c = makeScopedCounter(10);
  c.inc();
  c.inc();
  c.dec();
  console.log("Q5 scoped counter:", c.get()); // 11
}
