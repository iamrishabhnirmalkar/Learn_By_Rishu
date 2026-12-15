/**
 * ============================================================================
 * 1.2 var, let, and const — Complete Deep Explanation
 * ============================================================================
 *
 * Let's understand `var`, `let`, and `const` from the perspective of a
 * JavaScript engine and a professional software engineer — not just memorized
 * table facts.
 *
 * We will break this topic into 7 core concepts:
 *   1. Why `var`, `let`, and `const` Exist (ES5 -> ES6 Evolution)
 *   2. Scope Rules: Function Scope vs Block Scope (and Global Attachment)
 *   3. Creation Phase, Hoisting & the Temporal Dead Zone (TDZ)
 *   4. Redeclaration, Reassignment & Binding Immutability vs Object Mutability
 *   5. Variable Shadowing (Legal vs Illegal Shadowing)
 *   6. Loop Closures: Why `var` Fails and Per-Iteration `let` Works
 *   7. Engineering Best Practices: `const` First, `let` When Needed, Never `var`
 *
 * Followed by:
 *   8. Putting Everything Together
 *   9. Connected Concepts — What to Study Next
 *  10. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.02-var-let-and-const.js
 */

// ============================================================================
// CONCEPT 1: Why `var`, `let`, and `const` Exist (ES5 -> ES6 Evolution)
// ============================================================================
// From 1995 until ES6 (ECMAScript 2015), JavaScript only had `var` to declare
// variables. While simple, `var` caused widespread bugs in large codebases:
//   1. `var` ignores `{ ... }` blocks (`if`, `for`, `while`), leaking variables
//      into the enclosing function or global scope.
//   2. `var` silently allows redeclaring the exact same identifier in the same
//      scope, accidentally overwriting existing values.
//   3. `var` initializes to `undefined` before its line runs, masking use-before-
//      declaration bugs instead of throwing an error.
//   4. Top-level `var` in browser classic scripts attaches properties onto
//      `window`, risking collisions with built-in globals or third-party scripts.
//
// ES6 introduced `let` and `const` to fix ALL four issues without breaking old
// websites that still relied on `var` ("don't break the web").
//
// Quick Comparison Matrix:
//   +-------------------+---------------+---------------+---------------+
//   | Feature           | var           | let           | const         |
//   +-------------------+---------------+---------------+---------------+
//   | Scope             | Function/Glob | Block `{}`    | Block `{}`    |
//   | Hoisted?          | Yes (undef)   | Yes (TDZ)     | Yes (TDZ)     |
//   | Redeclare (same)  | Allowed       | SyntaxError   | SyntaxError   |
//   | Reassign          | Allowed       | Allowed       | TypeError     |
//   | Must initialize?  | No            | No            | Yes (Syntax)  |
//   | Global obj prop?  | Yes (browser) | No            | No            |
//   +-------------------+---------------+---------------+---------------+

console.log("=== CONCEPT 1: Evolution from var to let & const ===");
{
  var legacy = "ES5 variable";
  let modernMutable = "ES6 mutable binding";
  const modernConstant = "ES6 constant binding";

  modernMutable = "reassigned safely";
  console.log({ legacy, modernMutable, modernConstant });
}

// ============================================================================
// CONCEPT 2: Scope Rules — Function Scope vs Block Scope
// ============================================================================
// Scope determines where a declared identifier is visible and accessible.
//
// 2.1 Function Scope (`var`):
//   A `var` declaration belongs to the nearest enclosing FUNCTION (or module/
//   global scope if outside any function). Curly braces `{ }` from `if`, `for`,
//   `while`, or standalone blocks do NOT create a boundary for `var`.
//
// 2.2 Block Scope (`let` and `const`):
//   `let` and `const` belong to the nearest enclosing `{ ... }` block:
//   `if (...) { }`, `for (...) { }`, `try { } catch (e) { }`, `switch () { }`,
//   or standalone `{ }`.
//
// 2.3 Global Object Attachment (Browser vs Node.js CommonJS):
//   - In a browser classic `<script>`, top-level `var x = 1` creates `window.x`.
//     Top-level `let y = 2` and `const z = 3` live in the Global Lexical
//     Environment (Script scope), NOT on `window`!
//   - In Node.js CommonJS (`.js` files), Node wraps every file inside a module
//     function `(function(exports, require, module, __filename, __dirname) { ... })`,
//     so top-level `var` stays scoped to that file and does NOT attach to `globalThis`.
//
// Scope Boundary Diagram:
//   Function scope (var leaks out of `if`, stops at `function`)
//   +------------------------------------------------------+
//   | function demo() {                                    |
//   |   if (true) {                                        |
//   |     var a = 1;  ---> visible anywhere inside demo()  |
//   |     let b = 2;  ---> visible ONLY inside `if` block  |
//   |   }                                                  |
//   |   // `a` is accessible here; `b` throws ReferenceError|
//   | }                                                    |
//   +------------------------------------------------------+

console.log("\n=== CONCEPT 2: Function Scope vs Block Scope ===");
{
  function inspectScope() {
    if (true) {
      var leaked = "I escaped the if-block!";
      let trapped = "I stay inside the if-block";
      const alsoTrapped = "Me too";
      console.log("Inside block:", { trapped, alsoTrapped });
    }
    console.log("Outside block, var is still visible:", leaked);

    try {
      // `trapped` does not exist in function scope
      console.log(eval("trapped"));
    } catch (err) {
      console.log("Outside block, let throws:", err.name, "-", err.message);
    }
  }

  inspectScope();

  // In Node.js CommonJS, top-level `var` is module-wrapped, not on `globalThis`
  var moduleScopedVar = "CJS module scoped";
  console.log("Attached to globalThis in Node CJS?", globalThis.moduleScopedVar);
}

// ============================================================================
// CONCEPT 3: Creation Phase, Hoisting & the Temporal Dead Zone (TDZ)
// ============================================================================
// A common myth is: "`var` is hoisted, while `let` and `const` are NOT hoisted."
// That is FALSE! ALL declarations (`var`, `let`, `const`, `function`, `class`)
// are registered during the Execution Context's Creation Phase!
//
// What ACTUALLY differs is *initialization*:
//   1. `var`:
//      Creation Phase -> memory slot created AND initialized to `undefined`.
//      Execution Phase -> reading it before its line gives `undefined`.
//
//   2. `let` and `const`:
//      Creation Phase -> memory slot created, left UNINITIALIZED!
//      The region from entering the block until execution reaches the
//      declaration statement is the **Temporal Dead Zone (TDZ)**.
//      Reading/writing the variable in its TDZ throws `ReferenceError`.
//
// Why does `let`/`const` hoisting matter? (Proof via Shadowing):
//   If an inner block has `let x = 2`, and you read `x` BEFORE that line, JS
//   does NOT fall back to an outer `x = 1`! Why? Because the engine already knows
//   during the Creation Phase that the inner block owns an `x` — it's just
//   uninitialized (in the TDZ).

console.log("\n=== CONCEPT 3: Hoisting & TDZ Proof ===");
{
  console.log("var before declaration line:", earlyVar); // undefined
  var earlyVar = "now assigned";
  console.log("var after declaration line :", earlyVar);

  const outerX = "outer";
  function proveLetHoisting() {
    try {
      // If `let outerX` weren't hoisted, this would print "outer".
      // Because it IS hoisted into TDZ, this throws ReferenceError!
      console.log(outerX);
    } catch (err) {
      console.log("TDZ ReferenceError proves let hoists:", err.name, "-", err.message);
    }
    let outerX = "inner";
    return outerX;
  }

  console.log("After inner let declaration:", proveLetHoisting());
}

// ============================================================================
// CONCEPT 4: Redeclaration, Reassignment & Binding vs Value Mutability
// ============================================================================
// 4.1 Redeclaration:
//   - `var x = 1; var x = 2;` -> Allowed! The second `var` just acts like `x = 2`.
//   - `let x = 1; let x = 2;` -> SyntaxError at parse time before code even runs.
//   - Mixing `var` and `let`/`const` in the same scope -> SyntaxError.
//
// 4.2 Reassignment & `const` Mental Model:
//   `const` does NOT mean "the value is frozen forever."
//   `const` means **the binding (pointer between variable name and value) cannot
//   be reassigned**.
//
//   Memory Model:
//     const user  ----X (cannot point to a new object!) ---->  { name: "Rishu" }
//                                                                 ^
//                                                user.name = "Asha" (ALLOWED!)
//
//   To make an object's properties immutable (shallowly), use `Object.freeze(obj)`.
//   For nested objects, you need recursive freezing or immutable update patterns.

console.log("\n=== CONCEPT 4: Redeclaration & const Binding Immutability ===");
{
  var dup = 1;
  var dup = 2; // Silently overwrites
  console.log("Redeclared var:", dup);

  try {
    new Function("let a = 1; let a = 2;");
  } catch (err) {
    console.log("Redeclaring let throws:", err.name, "-", err.message);
  }

  // `const` allows mutating object contents, forbids reassigning the binding
  const profile = { name: "Rishu", tags: ["js"] };
  profile.name = "Rishu Kumar";
  profile.tags.push("node");
  console.log("Mutated const object:", profile);

  try {
    new Function("const x = 10; x = 20;")();
  } catch (err) {
    console.log("Reassigning const throws:", err.name, "-", err.message);
  }

  // Shallow freeze prevents top-level property mutations
  const frozen = Object.freeze({ role: "admin", nested: { level: 1 } });
  "use strict";
  try {
    frozen.role = "guest";
  } catch (err) {
    console.log("Mutating frozen property (strict):", err.name);
  }
  frozen.nested.level = 2; // Nested objects are NOT frozen by shallow Object.freeze!
  console.log("Shallow freeze nested object mutated:", frozen.nested.level);
}

// ============================================================================
// CONCEPT 5: Variable Shadowing (Legal vs Illegal Shadowing)
// ============================================================================
// Shadowing occurs when an inner scope declares a variable with the same name
// as an outer scope. Inside the inner scope, the inner binding hides the outer.
//
// Rules of Shadowing:
//   - `var` shadowed by `let`/`const` in inner block   -> LEGAL
//   - `let`/`const` shadowed by `let`/`const` in block -> LEGAL
//   - `let`/`const` shadowed by `var` in inner block   -> ILLEGAL (SyntaxError!)
//
// Why is `let x` -> `{ var x }` illegal?
//   Because `var x` ignores block boundaries and hoists to the enclosing
//   function/global scope — colliding directly with `let x` in the SAME scope!
//   Note: `{ let x }` inside a *new function* (`function f() { var x }`) IS
//   legal because the function creates a new scope boundary for `var`.

console.log("\n=== CONCEPT 5: Legal vs Illegal Shadowing ===");
{
  var outerVar = "outer-var";
  let outerLet = "outer-let";

  {
    let outerVar = "inner-let-shadowed-var"; // Legal
    const outerLet = "inner-const-shadowed-let"; // Legal
    console.log("Inside block:", { outerVar, outerLet });
  }
  console.log("Outside block unchanged:", { outerVar, outerLet });

  try {
    // `var x` tries to hoist out of `{ }` into the same scope as `let x`
    new Function("let x = 1; { var x = 2; }");
  } catch (err) {
    console.log("Illegal shadowing throws:", err.name, "-", err.message);
  }

  // Legal inside a new function boundary:
  function testFnBoundary() {
    var outerLet = "safe inside new function";
    return outerLet;
  }
  console.log("Shadowing let via var inside new function:", testFnBoundary());
}

// ============================================================================
// CONCEPT 6: Loop Closures — Why `var` Fails and Per-Iteration `let` Works
// ============================================================================
// One of the most famous JS interview puzzles is a `for` loop registering
// callbacks (like `setTimeout` or event listeners):
//
// Case A: `for (var i = 0; i < 3; i++)`
//   There is ONLY ONE `i` variable shared across all 3 iterations!
//   By the time the callbacks run after the loop finishes, `i` is `3`, so all
//   callbacks read `3`.
//
//   Memory picture with `var`:
//     cb0 ---\
//     cb1 ----+--> [ single `i` = 3 ]
//     cb2 ---/
//
// Case B: `for (let j = 0; j < 3; j++)`
//   The ECMAScript spec specifies special per-iteration lexical environment
//   binding for `let` in `for` loop headers! Each iteration gets its OWN fresh
//   `j` initialized from the previous iteration's value.
//
//   Memory picture with `let`:
//     cb0 --> [ iter 0 `j` = 0 ]
//     cb1 --> [ iter 1 `j` = 1 ]
//     cb2 --> [ iter 2 `j` = 2 ]
//
// Note on `for (const item of items)`:
//   `const` works in `for..of` and `for..in` because each iteration creates a
//   brand new binding (it is NOT reassigned — a fresh binding is created per
//   iteration). In a classic `for (const i = 0; i < 3; i++)`, `i++` tries to
//   reassign `const i`, throwing `TypeError`.

console.log("\n=== CONCEPT 6: Loop Closures with var vs let vs ES5 IIFE ===");
{
  const varCallbacks = [];
  for (var i = 0; i < 3; i++) {
    varCallbacks.push(() => i);
  }
  console.log("var loop callbacks:", varCallbacks.map((fn) => fn())); // [3, 3, 3]

  const letCallbacks = [];
  for (let j = 0; j < 3; j++) {
    letCallbacks.push(() => j);
  }
  console.log("let loop callbacks:", letCallbacks.map((fn) => fn())); // [0, 1, 2]

  // Legacy ES5 fix before `let` existed: IIFE creates a fresh function scope per step
  const iifeCallbacks = [];
  for (var k = 0; k < 3; k++) {
    ((capturedK) => {
      iifeCallbacks.push(() => capturedK);
    })(k);
  }
  console.log("ES5 IIFE fix      :", iifeCallbacks.map((fn) => fn())); // [0, 1, 2]

  // `const` works cleanly in `for..of`!
  const items = ["alpha", "beta"];
  const itemReaders = [];
  for (const item of items) {
    itemReaders.push(() => item);
  }
  console.log("const in for..of  :", itemReaders.map((fn) => fn())); // ["alpha", "beta"]
}

// ============================================================================
// CONCEPT 7: Engineering Best Practices
// ============================================================================
// Modern JavaScript style guides (Airbnb, Google, ESLint `prefer-const`, `no-var`):
//   1. Default to `const`: Signals intent ("this reference won't be reassigned"),
//      prevents accidental reassignments, and reduces cognitive load.
//   2. Use `let` only when reassignment is genuinely required (loop counters,
//      accumulators, state flags, conditional assignment).
//   3. Avoid `var` completely in modern JS/TS codebases.
//   4. Keep declarations as close as possible to where they are used to shrink
//      scope and eliminate TDZ confusion.

console.log("\n=== CONCEPT 7: Clean const-first Style ===");
{
  const TAX_RATE = 0.18;
  let runningSubtotal = 0;
  for (const price of [100, 250, 50]) {
    runningSubtotal += price;
  }
  const grandTotal = runningSubtotal * (1 + TAX_RATE);
  console.log("Subtotal:", runningSubtotal, "| Grand Total:", grandTotal);
}

// ============================================================================
// SECTION 8: Putting Everything Together
// ============================================================================
// Let's build a small, cohesive Button Action Registry that demonstrates:
//   - `const` for immutable config binding + `Object.freeze` for safety
//   - `let` for mutable state (invocation counters)
//   - Block-scoped `let` per loop iteration so each handler captures its own index
//   - Shadowing safely inside nested blocks
//
// Concept Map for this Program:
//   +------------------------------+------------------------------------------+
//   | Part of Example              | Concept Applied                          |
//   +------------------------------+------------------------------------------+
//   | `REGISTRY_CONFIG` + freeze   | `const` binding + shallow immutability   |
//   | `for (let i = 0; ...)`       | Per-iteration lexical binding in loops   |
//   | `let calls = 0` per handler  | Block/closure mutable state with `let`   |
//   | Inner `{ const label = ... }`| Safe block scoping & clean shadowing     |
//   +------------------------------+------------------------------------------+

console.log("\n=== SECTION 8: Putting Everything Together ===");
{
  const REGISTRY_CONFIG = Object.freeze({ prefix: "BTN", maxHandlers: 5 });

  function buildActionRegistry(actionNames) {
    const handlers = [];
    let totalRegistered = 0;

    for (let i = 0; i < actionNames.length; i++) {
      if (totalRegistered >= REGISTRY_CONFIG.maxHandlers) break;

      const label = `${REGISTRY_CONFIG.prefix}-${i + 1}:${actionNames[i]}`;
      let calls = 0;

      handlers.push(() => {
        calls += 1;
        return `[${label}] executed ${calls} time(s)`;
      });
      totalRegistered += 1;
    }

    return { handlers, totalRegistered };
  }

  const registry = buildActionRegistry(["Save", "Publish", "Archive"]);
  console.log("Total registered:", registry.totalRegistered);
  console.log(registry.handlers[0]());
  console.log(registry.handlers[0]());
  console.log(registry.handlers[2]());
}

// ============================================================================
// SECTION 9: Connected Concepts — What to Study Next
// ============================================================================
//   1. Data Types & Immutability       (See 1.03-data-types-primitive-vs-non-primitive.js)
//   2. Scope: Global, Function, Block  (See 1.08-scope-global-function-block.js)
//   3. Hoisting Deep Dive              (See 1.11-hoisting.js)
//   4. Temporal Dead Zone (TDZ)        (See 1.12-temporal-dead-zone.js)
//   5. Closures & Loop Capture         (See 1.13-closures.js)
//   6. Object.freeze vs Object.seal    (See 1.37-object-freeze-vs-object-seal.js)

// ============================================================================
// SECTION 10: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: Why does `let a = 1; { var a = 2; }` throw a SyntaxError?
//     -> `var a` ignores the block and hoists into the same scope as `let a`,
//        causing an illegal redeclaration (illegal shadowing).
//
// Q2: Does `const obj = { count: 1 }; obj.count = 2;` throw an error?
//     -> No! `const` prevents reassigning `obj`, not mutating properties inside
//        the referenced object.
//
// Q3: What is printed by:
//       for (var i = 0; i < 3; i++) {}
//       console.log(i);
//     -> `3` (because `var i` leaks out of the `for` block).
//
// Q4: What happens if you run `for (const i = 0; i < 3; i++) {}`?
//     -> `TypeError: Assignment to constant variable` on `i++`.
//        However, `for (const item of [1, 2, 3])` works because each iteration
//        creates a fresh `item` binding.
//
// Q5: How do you prove `let` is hoisted even though accessing it early throws?
//     -> An inner `let x` shadows an outer `x` BEFORE the `let x` line runs:
//        reading `x` before `let x` throws ReferenceError instead of reading outer `x`.
//
// Q6 (Practical Coding): Convert a legacy `var` handler builder to safe ES6.

console.log("\n=== SECTION 10: Quiz Verification ===");
{
  // Q3 verification
  for (var q3 = 0; q3 < 3; q3++) {}
  console.log("Q3 leaked var after loop:", q3); // 3

  // Q4 verification
  try {
    new Function("for (const i = 0; i < 3; i++) {}")();
  } catch (err) {
    console.log("Q4 const in classic for-loop:", err.name, "-", err.message);
  }

  // Q6 practical fix
  function createNumberedPrinters(count) {
    const printers = [];
    for (let idx = 0; idx < count; idx++) {
      printers.push(() => idx);
    }
    return printers;
  }
  console.log(
    "Q6 safe printers:",
    createNumberedPrinters(4).map((fn) => fn())
  );
}
