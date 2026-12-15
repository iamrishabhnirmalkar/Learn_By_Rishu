/**
 * @Topic 1.8 Scope: Global, Function, Block
 * @Summary How JS partitions variable visibility across Global, Module, Function,
 *          and Block scopes, plus `var` leakage and `catch`/loop block scopes.
 */

// ============================================================================
// Q1 (Conceptual): What are the main types of scope in JavaScript?
// ============================================================================
// Explanation:
// 1. Global Scope: Accessible everywhere. (In Node CommonJS, top-level variables
//    are actually wrapped in a module function, NOT truly global unless attached to `globalThis`.)
// 2. Function Scope: Created by `function` declarations/expressions/arrows. `var`,
//    `let`, and `const` inside a function cannot be accessed outside it.
// 3. Block Scope: Created by `{ ... }` (e.g., `if`, `for`, `while`, standalone blocks)
//    for `let`, `const`, and `class` (and functions in strict mode).
console.log("--- Q1: Global, Function, and Block Scope ---");
{
  const moduleOrTopVar = "outer";

  function demoFunctionScope() {
    var fnVar = "inside function";
    if (true) {
      let blockLet = "inside block";
      var leakedVar = "leaked from if-block to function";
      console.log("Inside if:", blockLet, "|", moduleOrTopVar);
    }
    console.log("Inside fn, after if:", leakedVar, "|", fnVar);
  }

  demoFunctionScope();
}

// ============================================================================
// Q2 (Tricky Output): Standalone `{ }` Blocks & `switch` Case Scope Trap
// ============================================================================
// Explanation:
// A `switch` statement creates ONE block scope across all `case` clauses!
// Declaring `let x` in two different `case` branches without `{}` throws SyntaxError!
console.log("--- Q2: Switch Case Single Block Scope Trap ---");
{
  function handleAction(type) {
    switch (type) {
      case "A": {
        const msg = "Action A";
        return msg;
      }
      case "B": {
        const msg = "Action B"; // Safe because wrapped in `{ }`
        return msg;
      }
      default:
        return "Unknown";
    }
  }

  console.log(handleAction("A"), "|", handleAction("B"));

  try {
    new Function("switch(1){ case 1: let x=1; break; case 2: let x=2; break; }");
  } catch (err) {
    console.log("Unbraced switch duplicate let:", err.name, "-", err.message);
  }
}

// ============================================================================
// Q3 (Tricky Output): Function Declarations inside Blocks (Strict vs Sloppy)
// ============================================================================
// Explanation:
// In strict mode, function declarations inside `{ }` are block-scoped.
// In sloppy mode, behavior historically varied across engines (annex B).
// Best practice: always use `const fn = () => {}` inside blocks for predictable scoping.
console.log("--- Q3: Block-Scoped Functions in Strict Mode ---");
{
  (function () {
    "use strict";
    if (true) {
      function blockHelper() {
        return "inside block";
      }
      console.log("Calling inside block:", blockHelper());
    }
    console.log("typeof blockHelper outside block (strict):", typeof blockHelper); // "undefined"
  })();
}

// ============================================================================
// Q4 (Tricky Output): `try / catch` Parameter Scope & Shadowing
// ============================================================================
// Explanation:
// The `catch (err)` parameter creates its own block scope for `err`.
// Inside `catch`, `err` shadows outer variables, and cannot be redeclared with `let`.
console.log("--- Q4: catch(err) Block Scope ---");
{
  const err = "outer error";
  try {
    throw new Error("boom");
  } catch (err) {
    console.log("Inside catch, err.message:", err.message);
  }
  console.log("Outside catch, err:", err); // "outer error"
}

// ============================================================================
// Q5 (Tricky Output): Global Object (`globalThis`) vs Module/Script Top-Level
// ============================================================================
// Explanation:
// In browsers, top-level `var x = 1` attaches to `window.x`, while `let`/`const`
// do NOT attach to `window`. In Node.js CommonJS, each file is wrapped in a function,
// so top-level `var` stays module-scoped and does NOT attach to `globalThis`.
console.log("--- Q5: globalThis vs Top-Level Variables in Node ---");
{
  var localModuleVar = "hello";
  globalThis.explicitGlobal = "world";

  console.log("globalThis.localModuleVar:", globalThis.localModuleVar); // undefined in Node CJS
  console.log("globalThis.explicitGlobal:", globalThis.explicitGlobal); // "world"
  delete globalThis.explicitGlobal;
}

// ============================================================================
// Q6 (Practical Coding): Avoiding Global Namespace Pollution with Scoped Modules
// ============================================================================
// Explanation:
// Using block/function scope to keep private state isolated while exposing only
// the public API.
console.log("--- Q6: Practical Scoped State Isolation ---");
{
  function createCounter(initial = 0) {
    let count = initial; // Function-scoped private state
    return {
      inc: () => ++count,
      dec: () => --count,
      value: () => count,
    };
  }

  const counterA = createCounter(10);
  const counterB = createCounter(0);
  counterA.inc();
  counterB.dec();
  console.log("counterA:", counterA.value(), "| counterB:", counterB.value());
}
